// Ponta a ponta da tela de produções (#109), rodado à parte do vitest: `npm run e2e:producoes`.
//
// Sobe o servidor e o Vite como os outros e2e (banco temporário, nada sai para a rede), com o Teable falso
// (tests/fixtures/teable-falso.mjs): a produção da arte, fictícia, carregada como Produções do PROMeiro. Quem abre não é
// administrador (a tela é de todo mundo que entrou). No computador, claro e escuro: a entrada no topo da fila, ao lado
// da Agenda, e o endereço próprio na área Designer; um bloco por praça na ordem das praças (as de fábrica),
// com as colunas Entrada · Produzindo · Entregue lado a lado dentro dele e a contagem de cada uma; os cards na ordem do prazo (no
// mesmo prazo, a ALTA primeiro, com o marca-texto da agenda), com a claquete, a atração, as artes, os designers e o
// prazo; o Entregue só com os dos últimos 3 dias; a arquivada fora; as sem card (a linha sem card, o filme) no bloco
// delas; a releitura a cada minuto, como a agenda; e a volta para a agenda. No celular, claro e escuro, as praças e as
// etapas uma embaixo da outra, sem rolar para o lado.
//
// #119, os blocos: a 1920px (claro) os quatro blocos cabem lado a lado e usam a largura toda; a 1440px (escuro) ficam
// lado a lado com a área rolando para o lado até a última praça; numa janela baixa, o topo do bloco e o das colunas
// ficam presos em cima ao rolar para baixo; no card estreito, nada passa da borda (a claquete quebra, não é cortada).
// No tablet, cabe um bloco inteiro e a área rola para o lado entre as praças. Nenhum pedido ao Trello, nem do navegador nem do servidor.
//
// #110, os botões: a Lia (ligada ao designer pelo e-mail no cadastro de designers) pega o card da Entrada ("Produzir")
// e volta o de Produzindo e o de Entregue para a Entrada; a mudança aparece na hora e fica depois de recarregar; o
// Trello de mentira recebe só escritas (o membro do card, mover de lista), nunca uma leitura; quando ele recusa, a tela
// volta atrás e mostra o motivo; a Produção sem card muda sem ir ao Trello. Quem não está ligado vê a tela sem os
// botões, com a explicação de a quem pedir. No celular, os botões têm 44px.
//
// #111, entregar: o card de Produzindo tem "Entregar". A Festa (1 arte, nenhuma marcada no checklist) vai para Entregue
// sem aviso (#382: Entregue vale como pronto) e, no Trello, para a saída da praça, sem marcar o checklist; entregue,
// mostra só "1 arte", sem a contagem. A Cozinha (sem card, sem a lista de artes) é entregue direto, sem ir ao Trello.
//
// #112, arrastar e desfazer: no computador, a Lia arrasta o card entre as colunas do mesmo bloco, e o efeito é o dos
// botões: pegar (entra no card do Trello), entregar direto da Entrada sem aviso (#382); com o card no ar, só as colunas do bloco dele para onde ele pode ir ficam marcadas,
// e soltar no bloco de outra praça não muda nada. Depois de cada mudança, a caixinha de desfazer: "Desfazer" volta o
// card na hora e faz o contrário no Trello (sai do card, volta para a entrada), e o desfeito fica depois de recarregar;
// quando o Trello recusa o desfazer, o card volta para onde a mudança o deixou, com o motivo. No celular, o card não se
// arrasta: a mudança é pelos botões, e a caixinha de desfazer tem os botões de 44px.
//
// #113, recolher e abrir: a Lia recolhe o bloco do RJ e o do G5, e cada um vira uma coluna estreita com a sigla e a
// contagem de cada coluna, e os outros blocos ficam com a largura; o servidor guarda (a preferência da pessoa), e depois
// de recarregar continuam recolhidos; a outra pessoa vê todos abertos; no celular, o recolhido é uma linha. Mostrar o
// bloco de novo também fica guardado. Um clique no card abre a Produção na própria tela: a linha do tempo (com o que a
// Lia fez), as artes do checklist e o link do card no Trello (a sem card, sem o link); fecha no ×, no Esc e fora, e o
// foco volta para o card. O clique num botão do card e o arrasto não abrem. Nada é lido do Trello.
//
// #146, a contagem das artes feitas: a arte marcada pela janela do After (aqui, já guardada na Produção) aparece no
// card como "1/3 artes" (#284), pela mesma regra da janela, sem faixa colorida na borda esquerda.
//
// #159, o topo, as praças e o movimento: o logo, o seletor de área e o perfil ficam no mesmo lugar (no máximo 1 px) na
// fila, nas Produções, nos Filmes e na Pauta, também no meio da troca de tela; sem o texto de explicação. No máximo 3
// praças abertas (a G5, o RJ e o SP; o INTER fechado, com o nome na vertical): abrir a quarta fecha a aberta há mais
// tempo, com a largura deslizando. A Produzindo vazia é fina e se abre ao arrastar e ao "Produzir", deslizando. O Entregue
// tem as divisórias por dia ("hoje", "ontem", "qua 25/11"). O contorno da coluna-alvo fica por cima do nome dela, e os
// cantos ficam certos com a área rolando. As praças se arrumam arrastando (mouse e toque), as vizinhas deslizando, e a
// ordem fica guardada por pessoa. Nada de "unha".
//
// #161, o espaço e a busca: com o mouse sobre o card da Entrada, o espaço faz o mesmo que o "Produzir" (o card desliza
// para a Produzindo, a Lia entra no card do Trello, a caixinha de desfazer abre); de novo, no card que já é dela, nada; com
// o foco na lupa, o espaço é do campo. A lupa do topo busca pela claquete, pela atração e pela pessoa, sem caixa nem
// acento, e acha também o entregue de 5 dias atrás, que os blocos não mostram, com o dia da entrega; a lista chega em
// cascata e sai esmaecendo, e os blocos voltam; um clique abre a Produção. No celular, a lupa toma a linha do título.
//
// #179, o filtro por campanha: pelo botão "Campanha" (a busca sem acento; a etiqueta do card abre a página, #171); as praças de sempre
// só com as Produções da campanha, e as contagens acompanham; o nome ao lado do título; o Esc e o × tiram; lembrado por
// pessoa; a campanha renomeada mostra o nome novo e a apagada não filtra mais. No celular, o botão tem 44px.
//
// #223, as visões: o seletor Lista · Por designer · Por atração e o do layout (empilhado · raias), com a opção que não
// está escolhida só no ícone; a escolha lembrada por pessoa. Por designer, o Sem designer primeiro (as Produções e os
// filmes sem designer à parte), a Produção de dois designers uma vez só (no primeiro, "com" o outro) e os VTs no fim; Por
// atração, as categorias com as atrações dentro. Em todas, a claquete primeiro e o status por último; os entregues em
// "+ N entregues"; os filtros e a busca valem; trocar de visão desliza os cards; com o movimento reduzido, nada anima. No
// computador, no tablet e no celular, claro e escuro, sem rolar a página para o lado e sem unha.
//
// #301, os títulos das colunas das artes ("arte", "complexidade" e "IA"), alinhados às colunas, só para quem tem o fogo e
// com ao menos um item; a IA de cada arte desligada (sem clique, sem guardar nada).
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:producoes
// Com CAPTURAS=pasta, grava as capturas de cada tela (densidade 2). Com VIDEO=pasta, grava o vídeo do movimento (#159).
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
/** Os 44 px de toque, com a folga do arredondamento do subpixel (#335: a pílula media 43.99998 px, que é 44 na tela). */
const DEDO = 44 - 0.01;
const { itensDoMenuDoCard, botoesDescentrados, letraAMao, textosInclinados, checksVerdes, ehPedidoAoTrello, lugarDaLupa, movimentoDaVaga, riscosRetos, rolagemNosCantos, sobreposicoes, vagaSemSalto } = require('./coerencia.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:producoes');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
/* A largura do computador nos testes do comportamento (#217): com os blocos dos filmes e dos VTs fechados ao lado, a
   1600 px cabem as três praças abertas (a 1440 px, duas; noComputador confere). */
const COMPUTADOR = 1600;
// sem cadastro de designer: vê a tela, não pega
const RUI = 'rui.sem.cadastro@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
// #233: o editor (fictício), com o papel Editor
const EDU = 'edu.lopes@exemplo.com';
const CAPTURAS = process.env.CAPTURAS || '';
const VIDEO = process.env.VIDEO || '';
// #261: com GRAVACOES=pasta, a sequência de quadros das vagas (o filtro das Produções, a conversa do card)
const GRAVACOES = process.env.GRAVACOES || '';
const VOCAB = { programas: [], redatores: [], editores: [], pauta: [] };

/* ---------- as datas, sempre em São Paulo ---------- */
const DIA = 86_400_000;
const agora = Date.now();
const dm = (n) => new Date(agora + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
// #334: as versões da chamada vêm da planilha da edição (a linha da pauta), não do nome da claquete: a da Novela
VOCAB.pauta = [{ chave: `NOVELA SINFONIA ${dm(2).replace('/', ' ')}`, editor: 'Editor Fictício', claquete: `NOVELA SINFONIA ${dm(2)} (AH)` }];
const ha = (n) => new Date(agora - n * DIA).toISOString();
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
/** O prazo como o card escreve: "amanhã", "sex 20/11". */
const prazo = (n) => {
  if (n === 1) return 'amanhã';
  const d = new Date(`${new Date(agora + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' })}T12:00:00Z`);
  return `${SEMANA[d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
};

// ids de card fictícios (24 caracteres hexadecimais)
const card = (n) => `c0ffee${String(n).padStart(18, '0')}`;
// #283: os cards do Trello anexados a um card (o card do filme anexado ao card da atração da sessão) e o shortLink → id
const ANEXOS_NO_TRELLO = new Map();
const SHORT_LINKS = new Map();
// a hora da última mudança no Teable (a entrada ou a entrega, a mais nova): a releitura do servidor, a cada minuto,
// só traz de novo o que mudou depois da carga, como no Teable; sem ela, trazia tudo e desfazia o que o teste mudou (#183)
const linha = (id, fields) => ({
  id,
  fields: { status: '[]', designers: null, arquivado: false, entregue: false, praca: null, filme: null, ...fields },
  lastModifiedTime: [fields.data_entrada, fields.data_entrega].filter(Boolean).sort().pop() ?? ha(1),
});
/* Os caminhos da arte (#202): o registro do projeto do Padeiro (a tabela projetos, #144) do card da Festa na Praça,
   criado no Windows e aberto depois no Mac. Servidor, volumes e pastas inventados. */
const PROJETOS = [
  { id: 'recPjE2e1', fields: { card_ID: card(2), aep: '\\\\servidor-ficticio\\ARTE\\SHOWS\\FESTA NA PRACA\\2026\\01_PROJETOS\\FESTA NA PRACA CHAMADA.aep', output: '\\\\servidor-ficticio\\SAIDA\\SHOWS\\FESTA NA PRACA', atracao: 'FESTA NA PRACA', momento: 'criado', data: ha(2) } },
  { id: 'recPjE2e2', fields: { card_ID: card(2), aep: '/Volumes/ARTE/SHOWS/FESTA NA PRACA/2026/01_PROJETOS/FESTA NA PRACA CHAMADA V2.aep', atracao: 'FESTA NA PRACA', momento: 'aberto', data: ha(1) } },
];

/** A produção da arte (fictícia). */
const ARTE = [
  // SP: duas no mesmo prazo (a ALTA primeiro) e uma sem card com o prazo mais perto
  linha('recProdE2e1', { card_ID: card(1), claquete: `Show da Noite ${dm(3)} SP`, artes: 'HOJE | AMANHÃ | DOMINGO', data_entrada: ha(1) }),
  linha('recProdE2e2', { card_ID: card(2), claquete: `Festa na Praça ${dm(3)} SP`, artes: 'HOJE', prioridade: 'ALTA', data_entrada: ha(1) }),
  linha('recProdE2e3', { card_ID: '', claquete: `Cozinha de Vó ${dm(1)} SP`, data_entrada: ha(2) }),
  // G5: produzindo, entregue ontem (fica), entregue há 5 dias (sai) e um filme sem card. A Novela com o código fora da
  // ordem de exibição ("(HA)"): a tela mostra "(AH)" (#280)
  linha('recProdE2e4', { card_ID: card(4), claquete: `Novela Sinfonia ${dm(2)} (HA)`, status: '["PRODUZINDO","AGUARDANDO MATERIAL"]', designers: '["Dora Lima","Enzo Prado"]', artes: 'HOJE | AMANHÃ', data_entrada: ha(2) }),
  linha('recProdE2e5', { card_ID: card(5), claquete: `Jogo Final ${dm(0)}`, status: '["FINALIZADO"]', designers: '["Dora Lima"]', entregue: true, data_entrada: ha(3), data_entrega: ha(1) }),
  linha('recProdE2e6', { card_ID: card(6), claquete: `Jogo Antigo ${dm(-4)}`, status: '["FINALIZADO"]', designers: '["Enzo Prado"]', entregue: true, data_entrada: ha(8), data_entrega: ha(5) }),
  linha('recProdE2e8', { card_ID: '', claquete: `Filme da Tarde ${dm(4)}`, status: '["FILME"]', filme: [{ id: 'recFilmeE2e', title: 'Filme da Tarde' }], data_entrada: ha(1) }),
  // RJ: arquivada (sai)
  linha('recProdE2e7', { card_ID: card(7), claquete: `RIO Show ${dm(2)}`, status: '["PRODUZINDO"]', designers: '["Dora Lima"]', arquivado: true, data_entrada: ha(2) }),
];

async function abrir(navegador, url, opcoes, hash = '#/designer/producoes', { relogio = false, email = LIA, vocab = VOCAB } = {}) {
  const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': email }, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}), ...opcoes });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url }]);
  // vocab null: o vocabulário de verdade do servidor (#281: a atração cadastrada entra nele)
  if (vocab) await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: vocab }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  if (relogio) await p.clock.install();
  const erros = [];
  const aoTrello = [];
  const leituras = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  p.on('request', (r) => {
    // o pedido ao Trello é pelo endereço dele (o módulo TrelloEPracasDaConfiguracao.tsx, do Vite, não conta)
    if (ehPedidoAoTrello(r.url())) aoTrello.push(r.url());
    if (new URL(r.url()).pathname === '/api/producoes/por-praca') leituras.push(r.url());
  });
  await p.goto(`${url}${hash}`);
  return { ctx, p, erros, aoTrello, leituras };
}
const fundoEscuro = (p) =>
  p.evaluate(() => {
    const [r, g, b] = getComputedStyle(document.body).backgroundColor.match(/\d+/g).map(Number);
    return r + g + b < 200;
  });
/**
 * A vaga do item passa pelo `estado` (`saindo` ou `entrando`) durante a `acao` (#307). O estado dura o tempo da
 * animação: esperar por ele depois da ação perdia a vaga quando a página ocupada a terminava antes da primeira olhada
 * (o "card aberto" que às vezes parava 30 s). O observador entra antes da ação e anota a vaga no instante em que ela
 * aparece no diálogo.
 */
async function passaPelaVaga(p, estado, item, texto, acao) {
  await p.evaluate(([estado, item, texto]) => {
    window.__vagaPassou = false;
    const olhar = () => {
      if ([...document.querySelectorAll(`[role="dialog"] .vaga-y.${estado} ${item}`)].some((e) => e.textContent.includes(texto))) window.__vagaPassou = true;
    };
    window.__olhoDaVaga = new MutationObserver(olhar);
    window.__olhoDaVaga.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  }, [estado, item, texto]);
  await acao();
  await p.waitForFunction(() => window.__vagaPassou);
  await p.evaluate(() => window.__olhoDaVaga.disconnect());
}
/** O nome do dia no balão do prazo, sem a marca ao lado (#293: o "plantão" no sábado e no domingo): é o que o card
    mostra (#307: o quinto dia do balão é um sábado quando hoje é terça, e o rótulo saía "sáb 5/12plantão"). */
const nomeDoDia = (dia) => dia.locator('.n').evaluate((n) => {
  const c = n.cloneNode(true);
  for (const m of c.querySelectorAll('.cfg-escolher-marca')) m.remove();
  return c.textContent.trim();
});
const semRolagemDeLado = async (p, onde) => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};
const textos = async (l) => (await l.allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());
const hash = (p) => new URL(p.url()).hash;
const coluna = (p, praca, k) => p.locator(`.prod-bloco[data-praca="${praca}"] .prod-coluna[data-coluna="${k}"]`);
/** As claquetes da coluna, só o nome (sem o sufixo das versões, #152, que versoesNosCards confere). */
const claquetes = (p, praca, k) =>
  coluna(p, praca, k)
    .locator('.prod-claquete')
    .evaluateAll((es) => es.map((e) => [...e.querySelectorAll('.prod-claquete-texto')].map((t) => [...t.childNodes].filter((n) => !n.classList?.contains('sufixo-versoes')).map((n) => n.textContent).join('')).join('').replace(/\s+/g, ' ').trim()));
/** As divisórias de data da coluna (#284): o dia e, na recolhida, "(recolhida, N)". */
const diasDe = (p, praca, k) => coluna(p, praca, k).locator('.prod-dia').evaluateAll((ds) => ds.map((d) => `${d.querySelector('.prod-dia-botao > span').textContent}${d.hasAttribute('data-recolhido') ? ` (recolhida, ${d.querySelector('.prod-conta')?.textContent})` : ''}`));
const contas = async (p, praca) => Promise.all(['entrada', 'produzindo', 'entregue'].map(async (k) => Number(await coluna(p, praca, k).locator('h3 .prod-conta').textContent())));
/** Abre a linha do tempo do card aberto (#349: ela vem sempre recolhida), e espera os itens. */
async function abrirOTempo(painel, tocar = false) {
  const botao = painel.getByRole('button', { name: 'Linha do tempo' });
  if ((await botao.getAttribute('aria-expanded')) !== 'true') await (tocar ? botao.tap() : botao.click());
  await painel.locator('.cu-gaveta.aberta').waitFor();
}
/** #403: as frases da linha do tempo do card aberto, com quem fez na frente (o data-card de cada evento é o
    "quando|frase"; na tela, o nome e a ação ficam em colunas), também as dos grupos recolhidos. */
const frasesDoTempo = (painel) => painel.locator('.cu-tempo-caixa .lt-lista .lt-item').evaluateAll((is) => is.filter((i) => !i.closest('.saindo')).map((i) => i.dataset.card.split('|').slice(1).join('|')));
const cardDe = (p, claquete) => p.locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: claquete }) });

/* ---------- #159: o topo parado ---------- */
/** O logo, o seletor de área (para quem tem mais de uma) e o perfil: onde cada um está, em px da janela. */
const PECAS_DO_TOPO = ['.barra-topo .bib-marca', '.barra-topo .seletor-area', '.barra-topo .perfil'];
const posicoesDoTopo = (p) =>
  p.evaluate((pecas) => pecas.map((s) => {
    const e = document.querySelector(s);
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }), PECAS_DO_TOPO);
/** Os caminhos do topo, pela ordem (#168). */
const caminhosNaOrdem = (p) => p.locator('.barra-topo nav.caminhos-do-topo a').evaluateAll((as) => as.map((a) => a.getAttribute('aria-label')));
/** Mede, quadro a quadro, onde fica cada ícone dos caminhos (pela ordem) a partir de agora, por 1,2 s. Cada tela monta o
    topo dela, então a medida acha o nav de novo a cada quadro. */
const comecarAMedirOsIcones = (p) =>
  p.evaluate(() => {
    const quadros = [];
    window.__quadrosDosIcones = quadros;
    const inicio = performance.now();
    const medir = () => {
      const icones = [...document.querySelectorAll('.barra-topo nav.caminhos-do-topo .caminho-icone')];
      // no celular, os caminhos rolam de lado na barra para mostrar o da tela (#209): a medida é dentro do nav, sem a rolagem
      const rolou = document.querySelector('.barra-topo nav.caminhos-do-topo')?.scrollLeft ?? 0;
      // (o caminho que o papel não usa fica escondido no celular, #269: sem lugar, null)
      quadros.push([Math.round(performance.now() - inicio), ...icones.map((i) => (i.getBoundingClientRect().width ? i.getBoundingClientRect().left + rolou : null))]); // [ms, x...]
      if (performance.now() - inicio < 1200) requestAnimationFrame(medir);
    };
    medir();
  });
/** Os ícones dos caminhos só deslizam (#168): cada ícone que muda de lugar leva um tempo de ponta a ponta (um pulo iria
    de uma ponta à outra num quadro só). Pelo tempo e não em px por quadro: a curva --suave começa rápida, e um quadro
    longo da tela nova chegando faz um passo grande sem ser pulo. No computador, o primeiro fica parado; no celular (sem
    o nome), todos. */
async function iconesSemPulo(p, comNome, onde) {
  const todos = (await p.evaluate(() => window.__quadrosDosIcones)).filter((q) => q.length > 1);
  assert.ok(todos.length > 10, `${onde}: os quadros medidos`);
  const n = todos[todos.length - 1].length;
  const quadros = todos.filter((q) => q.length === n);
  for (let j = 1; j < n; j++) {
    const xs = quadros.map((q) => q[j]);
    // o escondido no celular (#269) não tem lugar para medir
    if (xs.some((x) => x === null)) continue;
    const [de, para] = [xs[0], xs[xs.length - 1]];
    if (!comNome || j === 1) {
      assert.ok(Math.max(...xs) - Math.min(...xs) <= 1, `${onde}: o ícone ${j} parado`);
      continue;
    }
    if (Math.abs(para - de) <= 4) continue;
    const saiu = quadros.findIndex((q) => Math.abs(q[j] - de) > 1);
    // chegou: o primeiro quadro depois do último ainda fora do lugar
    const chegou = quadros.length - [...quadros].reverse().findIndex((q) => Math.abs(q[j] - para) > 1);
    const ms = quadros[chegou][0] - quadros[saiu - 1][0];
    assert.ok(chegou - saiu >= 2 && ms >= 100, `${onde}: o ícone ${j} desliza de ${de.toFixed(0)} a ${para.toFixed(0)} (em ${ms} ms, ${chegou - saiu} quadros no meio)`);
  }
}
/** O topo no mesmo lugar de antes: no máximo 1 px em cada lado de cada peça. */
async function topoParado(p, antes, onde) {
  const agora = await posicoesDoTopo(p);
  PECAS_DO_TOPO.forEach((peca, i) => {
    assert.equal(!!agora[i], !!antes[i], `${onde}: ${peca} ${antes[i] ? 'continua' : 'não aparece'}`);
    if (!antes[i]) return;
    const anda = Math.max(...['left', 'top', 'right', 'bottom'].map((k) => Math.abs(agora[i][k] - antes[i][k])));
    assert.ok(anda <= 1, `${onde}: ${peca} parado (andou ${anda.toFixed(1)}px: ${JSON.stringify(antes[i])} → ${JSON.stringify(agora[i])})`);
  });
}

/** Onde estão os blocos e a área deles (em px da janela), e quanto a área rola. */
const medidasDosBlocos = (p) =>
  p.locator('.prod-blocos').evaluate((a) => {
    const r = a.getBoundingClientRect();
    const estilo = getComputedStyle(a);
    return {
      area: { left: r.left + parseFloat(estilo.paddingLeft), right: r.left + a.clientWidth - parseFloat(estilo.paddingRight), top: r.top },
      largura: a.clientWidth,
      rolaDeLado: a.scrollWidth - a.clientWidth,
      // #284: as abertas (as recolhidas ficam na pilha, à esquerda, que começa a área)
      blocos: [...a.querySelectorAll(':scope > .prod-bloco')].map((b) => {
        const c = b.getBoundingClientRect();
        return { praca: b.dataset.praca, left: c.left, right: c.right, top: Math.round(c.top), width: c.width };
      }),
      inicio: a.firstElementChild?.getBoundingClientRect().left ?? r.left,
      pilha: [...a.querySelectorAll(':scope > .prod-pilha > .prod-bloco')].map((b) => b.dataset.praca),
    };
  });
/** Os elementos do card que passam da borda dele (nada deveria). */
const passamDaBorda = (p) =>
  p.locator('.prod-card').evaluateAll((cs) =>
    cs.flatMap((c) => {
      const r = c.getBoundingClientRect();
      // (o nome do botão que se expande, #239, fica recortado de propósito até o hover)
      // (#412: o título de uma linha corta o que passa dele com as reticências, de propósito: conta só a caixa dele)
      return [...c.querySelectorAll('*')].filter((e) => !e.closest('.botao-que-se-expande-texto') && !e.parentElement.closest('.numa-linha')).filter((e) => {
        const q = e.getBoundingClientRect();
        return q.width > 0 && (q.left < r.left - 0.5 || q.right > r.right + 0.5 || (e.scrollWidth > e.clientWidth + 1 && !e.classList.contains('numa-linha')));
      }).map((e) => `${c.querySelector('.prod-claquete').textContent} · ${e.className} ${JSON.stringify([r.left, r.right, e.getBoundingClientRect().left, e.getBoundingClientRect().right, e.scrollWidth, e.clientWidth])}`);
    }),
  );

/** As versões da chamada nos cards (#121, #152), como o sufixo colado no fim do nome: as do Roteiro da Festa (sem a
    planilha: as do roteiro, sem aviso), as da planilha da edição na Novela (#334: o "(HA)" do nome sai e o código da
    planilha entra, uma vez só), nada no Show da Noite. Nenhuma etiqueta embaixo do nome. Com `ligado` false, só o nome. */
async function versoesNosCards(p, onde, ligado = true) {
  const nomeDe = async (claquete) => (await cardDe(p, claquete).locator('.prod-claquete').textContent()).replace(/\s+/g, ' ').trim();
  assert.equal(await p.locator('.prod-card .codigo-versoes, .prod-card .versoes-do-card').count(), 0, `${onde}: nenhuma etiqueta embaixo do nome`);
  if (!ligado) {
    assert.equal(await p.locator('.prod-card .sufixo-versoes').count(), 0, `${onde}: desligado, nenhum código`);
    assert.equal(await nomeDe('Festa na Praça'), `Festa na Praça ${dm(3)} SP`, `${onde}: desligado, a Festa só com o nome`);
    assert.equal(await nomeDe('Novela Sinfonia'), `Novela Sinfonia ${dm(2)}`, `${onde}: desligado, a Novela só com o nome`);
    return;
  }
  assert.equal(await nomeDe('Festa na Praça'), `Festa na Praça ${dm(3)} SP (A)`, `${onde}: a Festa com a versão do roteiro no fim do nome`);
  assert.equal(await cardDe(p, 'Festa na Praça').locator('.sufixo-versoes').getAttribute('title'), 'amanhã, das artes do roteiro', `${onde}: a dica da Festa diz de onde veio`);
  // #406: o roteiro dizer outra versão é transformação, não divergência: nenhum card avisa
  assert.ok(!/o roteiro diz|a planilha diz/.test(await p.locator('.prod-card').allInnerTexts().then((t) => t.join('\n'))), `${onde}: nenhum aviso de versão nos cards`);
  assert.equal(await nomeDe('Novela Sinfonia'), `Novela Sinfonia ${dm(2)} (AH)`, `${onde}: a Novela com o código da planilha, uma vez só`);
  assert.equal(await cardDe(p, 'Novela Sinfonia').locator('.sufixo-versoes').getAttribute('title'), 'amanhã e hoje, da planilha da edição', `${onde}: a dica diz o que quer dizer e de onde veio`);
  assert.equal(await cardDe(p, 'Show da Noite').locator('.sufixo-versoes').count(), 0, `${onde}: sem versão, sem sufixo`);
}

/**
 * O movimento que começou (#159), gravado pela página enquanto acontece (a medida depois do clique chega tarde numa
 * máquina ocupada): as transições de largura (o elemento e a propriedade) e as animações do deslize (o card pela
 * data-producao, o bloco pela data-praca). `gravarMovimento` zera e começa; `movimento` devolve o que houve.
 */
const gravarMovimento = (p) =>
  p.evaluate(() => {
    window.__movimento = [];
    if (window.__gravando) return;
    window.__gravando = true;
    const nome = (e) => (e.dataset?.producao ? `card ${e.querySelector('.prod-claquete-texto')?.textContent.trim()}` : e.dataset?.praca !== undefined && e.classList.contains('prod-bloco') ? `bloco ${e.dataset.praca}` : e.className);
    document.addEventListener('transitionrun', (ev) => window.__movimento.push(`transição ${ev.propertyName} ${nome(ev.target)}`), true);
    const animar = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      window.__movimento.push(`deslize ${nome(this)}`);
      return animar.apply(this, args);
    };
  });
const movimento = (p) => p.evaluate(() => window.__movimento);

/** Espera o movimento da tela parar (#159): as animações que têm fim. */
// o trilho do tempo da caixinha do desfazer (8 s) não conta: esperar por ele fecharia a caixinha
const quieta = (p) => p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().endTime !== Infinity && !a.effect?.target?.classList?.contains('desfazer-trilho')).map((a) => a.finished.catch(() => {}))));

/** Os blocos lado a lado: a 1920px cabem todos e usam a largura toda; a 1440px, a área rola para o lado. */
async function blocosLadoALado(p, largura) {
  await quieta(p);
  const m = await medidasDosBlocos(p);
  // #284: as abertas lado a lado; as recolhidas (as vazias) na pilha, à esquerda. #419: os Filmes abrem junto com as
  // praças, em qualquer largura (os VTs, sem Produção aqui, ficam na pilha como toda praça vazia)
  assert.deepEqual(m.blocos.map((b) => b.praca), ['G5', 'FILMES', 'SP']);
  assert.deepEqual(m.pilha, ['RJ', 'INTER', 'VTS']);
  assert.equal(new Set(m.blocos.map((b) => b.top)).size, 1, `${largura}: os blocos ficam lado a lado`);
  for (let i = 1; i < m.blocos.length; i++) assert.ok(m.blocos[i].left >= m.blocos[i - 1].right, `${largura}: um bloco depois do outro`);
  // dentro do bloco, as três colunas lado a lado
  const topos = await p.locator('.prod-bloco[data-praca="SP"] .prod-coluna').evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
  assert.equal(new Set(topos).size, 1, `${largura}: no bloco, as colunas ficam lado a lado`);
  assert.deepEqual(await passamDaBorda(p), [], `${largura}: nada passa da borda do card`);
  // no topo de cada coluna, o nome inteiro e a contagem na mesma linha (#309: a aberta sem a bolinha, o nome é a régua)
  const nomes = await p.locator('.prod-coluna:not(.fina) h3').evaluateAll((hs) =>
    hs.map((h) => ({ cortado: h.querySelector('.prod-coluna-nome').scrollWidth > h.querySelector('.prod-coluna-nome').clientWidth, linha: Math.abs(h.querySelector('.prod-conta').getBoundingClientRect().top - h.querySelector('.prod-coluna-nome').getBoundingClientRect().top) < 12 })),
  );
  assert.ok(nomes.every((n) => !n.cortado && n.linha), `${largura}: o nome da coluna e a contagem na mesma linha (${JSON.stringify(nomes)})`);
  // #210: a tela abre com o que cabe: a 1920 e a 1440 px, as três abertas e a fechada cabem (#454: sem esticar; a
  // área rola para o lado quando a pessoa abre mais do que cabe, como no tablet)
  // #217: a 1440 px, com os blocos dos filmes e dos VTs, a terceira aberta pela pessoa faz a área rolar
  if (largura >= 1920) assert.ok(m.rolaDeLado <= 1, `${largura}: os três abertos e os fechados cabem (${m.rolaDeLado}px a rolar)`);
  // #239: o mínimo de cada bloco vem das colunas dele (a vazia é fina): a 1440 px, as três abertas podem caber; o que não
  // cabe rola (conferido em asVisoes, a 1000 px). Nenhuma coluna com card fica abaixo da largura de leitura
  // (#412: a compacta, a Entregue de início, fica na largura mínima dela)
  else {
    assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-coluna:not(.fina):not(.compacta)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width))).every((w) => w >= 199), `${largura}: as colunas com card na largura de leitura`);
    assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-coluna.compacta:not(.fina)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width))).every((w) => w >= 169), `${largura}: as compactas na largura mínima delas`);
  }
  // #454: a praça tem a largura da soma das colunas dela: não estica para encher a tela (a sobra fica à direita) e, passando da tela, a área rola
  assert.ok(m.inicio - m.area.left <= 1 && (m.blocos.at(-1).right <= m.area.right + 1 || m.rolaDeLado > 0), `${largura}: os blocos começam na borda, sem esticar: a sobra à direita ou a rolagem (${JSON.stringify(m.area)})`);
}

/** Numa janela baixa, cada praça rola sozinha (#210): as colunas do bloco rolam por dentro, com o topo do bloco parado e
    o nome das colunas preso em cima; a área dos blocos e a página não rolam para baixo, e as outras praças ficam onde
    estavam. A quina do nome preso continua redonda com os cards passando por baixo. */
async function topoPreso(p, largura) {
  await p.setViewportSize({ width: largura, height: 460 });
  await p.waitForTimeout(100);
  const area = p.locator('.prod-blocos');
  assert.ok(await area.evaluate((a) => a.scrollHeight <= a.clientHeight + 1), 'a área dos blocos não rola para baixo: cada praça rola sozinha');
  // a praça que mais rola
  const praca = await p.locator('.prod-bloco:not(.recolhido)').evaluateAll((bs) => {
    const rola = (b) => { const c = b.querySelector(':scope > .prod-colunas'); return c.scrollHeight - c.clientHeight; };
    return [...bs].sort((a, b) => rola(b) - rola(a))[0].dataset.praca;
  });
  const bloco = p.locator(`.prod-bloco[data-praca="${praca}"]`);
  const colunas = bloco.locator(':scope > .prod-colunas');
  const antes = await bloco.evaluate((b) => ({ topo: b.querySelector('.prod-bloco-topo').getBoundingClientRect().top, rola: b.querySelector(':scope > .prod-colunas').scrollHeight - b.querySelector(':scope > .prod-colunas').clientHeight }));
  assert.ok(antes.rola > 40, `numa janela baixa, a praça ${praca} rola para baixo (${antes.rola}px)`);
  // rola até um card ficar passando por baixo do nome preso (a fenda depende disso; com o cabeçalho que baixa, 8 px de
  // folga), ou até o fim
  // (primeiro desce um pouco: o cabeçalho baixa, e só então a medida vale)
  await colunas.evaluate((c) => (c.scrollTop = 44));
  await p.waitForTimeout(350);
  await colunas.evaluate((c) => {
    const passando = () =>
      [...c.querySelectorAll('.prod-coluna')].some((col) => {
        const fim = col.querySelector('h3').getBoundingClientRect().bottom;
        return [...col.querySelectorAll('.prod-card')].some((x) => x.getBoundingClientRect().top < fim - 4 && x.getBoundingClientRect().bottom > fim + 4);
      });
    for (let y = 44; y <= c.scrollHeight; y += 4) {
      c.scrollTop = y;
      if (passando()) break;
    }
  });
  await p.waitForTimeout(350);
  const preso = await bloco.evaluate((b) => {
    const c = b.querySelector(':scope > .prod-colunas');
    const h3 = c.querySelector('.prod-coluna h3').getBoundingClientRect();
    // a quina: o canto do nome preso é do nome (pintado com o fundo do bloco), nunca da coluna que rolou nem de um card
    // passando por baixo (era o que deixava a quina reta)
    const quinas = [...c.querySelectorAll('.prod-coluna:not(.fina) h3')].map((h) => {
      const r = h.getBoundingClientRect();
      return [document.elementFromPoint(r.left + 1, r.top + 1), document.elementFromPoint(r.right - 1, r.top + 1)].every((e) => e?.closest('h3') === h);
    });
    return { topo: b.querySelector('.prod-bloco-topo').getBoundingClientRect().top, colunasTopo: c.getBoundingClientRect().top, nome: h3.top, quinas, rolou: c.scrollTop };
  });
  assert.ok(preso.rolou > 40 && Math.abs(preso.topo - antes.topo) <= 1, `o topo do bloco fica parado (${JSON.stringify(preso)})`);
  assert.ok(Math.abs(preso.nome - preso.colunasTopo) <= 1, 'o nome da coluna fica preso em cima, logo abaixo do topo do bloco');
  assert.ok(preso.quinas.every(Boolean), `a quina do nome preso continua redonda: nenhum card nela (${JSON.stringify(preso.quinas)})`);
  // as outras praças não rolaram
  assert.deepEqual(await p.locator(`.prod-bloco:not(.recolhido):not([data-praca="${praca}"]) > .prod-colunas`).evaluateAll((cs) => cs.map((c) => c.scrollTop)).then((t) => t.filter((x) => x > 0)), [], 'cada praça rola sozinha');
  const cantos = await bloco.evaluate((b) => {
    const e = (s, q) => getComputedStyle(b.querySelector(s), q);
    return { topo: e('.prod-bloco-topo').borderTopLeftRadius, nome: e('.prod-coluna h3', '::before').borderTopLeftRadius, fundo: e('.prod-coluna h3').backgroundColor === getComputedStyle(b).backgroundColor, coluna: e('.prod-coluna').borderTopLeftRadius, bloco: getComputedStyle(b).overflow, corte: e('.prod-coluna').overflow, raio: getComputedStyle(b).borderTopLeftRadius };
  });
  assert.deepEqual(cantos, { topo: '13px', nome: '10px', fundo: true, coluna: '10px', bloco: 'clip', corte: 'clip', raio: '14px' }, 'os cantos redondos com a praça rolando');
  // #167: rolada, o cabeçalho da coluna baixa e a fenda aparece onde há card
  // passando por baixo; de volta ao topo, tudo volta
  const rolada = await bloco.evaluate((b) => {
    const cobertas = [...b.querySelectorAll('.prod-coluna[data-coberta]')];
    return {
      marcada: b.hasAttribute('data-rolada'),
      outras: document.querySelectorAll('.prod-bloco[data-rolada]').length,
      cabeca: parseFloat(getComputedStyle(b.querySelector('.prod-coluna:not(.fina) h3')).paddingTop),
      cobertas: cobertas.length,
      fenda: cobertas.map((c) => getComputedStyle(c.querySelector('h3'), '::after').opacity),
      semFenda: [...b.querySelectorAll('.prod-coluna:not([data-coberta]) h3')].map((h) => getComputedStyle(h, '::after').opacity),
    };
  });
  assert.ok(rolada.marcada && rolada.outras === 1 && rolada.cabeca === 6, `rolada: o cabeçalho baixa, só nessa praça (${JSON.stringify(rolada)})`);
  assert.ok(rolada.cobertas > 0 && rolada.fenda.every((o) => o === '1') && rolada.semFenda.every((o) => o === '0'), `a fenda só onde há card por baixo (${JSON.stringify(rolada)})`);
  await capturar(p, `01b-producoes-${largura}-rolada`);
  assert.ok(await p.evaluate(() => scrollY === 0), 'quem rola é a praça, não a página');
  // #167: o hover do card é o da agenda: só a borda, sem subir nem sombra a mais (#309: a sombra colada de sempre)
  const card = p.locator('.prod-card').first();
  const sombraParada = await card.evaluate((c) => getComputedStyle(c).boxShadow);
  assert.match(sombraParada, /rgba\(0, 0, 0/, 'o card com a sombra colada');
  await card.hover();
  await p.waitForTimeout(250);
  const hover = await card.evaluate((c) => ({ transform: getComputedStyle(c).transform, sombra: getComputedStyle(c).boxShadow }));
  assert.deepEqual(hover, { transform: 'none', sombra: sombraParada }, 'o hover não levanta o card');
  await p.mouse.move(2, 2);
  await colunas.evaluate((c) => (c.scrollTop = 0));
  await p.waitForTimeout(350);
  const noTopo = await bloco.evaluate((b) => ({ marcada: b.hasAttribute('data-rolada'), cobertas: b.querySelectorAll('.prod-coluna[data-coberta]').length }));
  assert.ok(!noTopo.marcada && noTopo.cobertas === 0, `no topo, a fenda some (${JSON.stringify(noTopo)})`);
  await p.setViewportSize({ width: largura, height: 1000 });
}

async function noComputador(navegador, url, tema, chamadasAoTrello) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  // o claro a 1920px, o escuro a 1440px
  const largura = tema === 'dark' ? 1440 : 1920;
  const { ctx, p, erros, aoTrello, leituras } = await abrir(navegador, url, { viewport: { width: largura, height: 1000 }, colorScheme: tema }, '', { relogio: tema === 'light' });
  assert.equal(await fundoEscuro(p), tema === 'dark');

  // a entrada no topo da fila, ao lado da Agenda; o endereço próprio, na área Designer
  await p.locator('.barra-topo .perfil').waitFor();
  const naFila = await posicoesDoTopo(p);
  await p.locator('.barra-topo .topo-producoes').click();
  await p.locator('.prod-pagina').waitFor();
  await topoParado(p, naFila, `${largura}: da fila para as Produções, logo depois do clique`);
  await p.locator('.prod-bloco').first().waitFor();
  await topoParado(p, naFila, `${largura}: nas Produções`);
  await quieta(p);
  assert.equal(hash(p), '#/designer/producoes');
  assert.equal((await p.locator('.prod-cabeca h1').textContent()).trim(), 'Produções');
  // sem o texto de explicação (#159)
  assert.equal(await p.locator('.prod-sub').count(), 0, 'sem o texto de explicação');
  assert.equal(await p.getByText(/Um bloco por praça/).count(), 0, 'sem o texto de explicação');
  // no máximo 3 praças abertas: a quarta (o INTER) fechada, com a sigla no topo, menor (#284 reaberto: na vertical,
  // lida de baixo para cima, no computador; o nome inteiro no leitor de tela) e o fundo da coluna vazia só no cabeçalho, sem o painel cinza até o pé. #217: com os blocos dos filmes e
  // dos VTs fechados ao lado, a 1440 px cabem duas abertas
  // #284: o RJ e o INTER, sem Produção, ficam na pilha; a 1920 px cabem as três com card (os Filmes por último)
  assert.deepEqual(await recolhidos(p), ['RJ', 'INTER'], 'sem escolha, as que cabem abertas');
  assert.deepEqual(await p.locator('.prod-bloco.recolhido[data-sem-opcao]').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['VTS'], '#419: os Filmes (#282: praça sem opção no Trello) abrem junto com as praças, em qualquer largura; os VTs, sem Produção, na pilha (#284)');
  const inter = await p.locator('.prod-bloco[data-praca="INTER"] h2').evaluate((h) => {
    const sigla = h.querySelector('.prod-sigla').getBoundingClientRect();
    const bloco = h.closest('.prod-bloco').getBoundingClientRect();
    return { modo: getComputedStyle(h).writingMode, deitada: sigla.width > sigla.height, dentro: sigla.left >= bloco.left && sigla.right <= bloco.right, noTopo: sigla.top - bloco.top < 140, tam: parseFloat(getComputedStyle(h.querySelector('.prod-sigla')).fontSize), leitor: h.textContent };
  });
  assert.ok(inter.modo === 'vertical-rl' && !inter.deitada && inter.dentro && inter.noTopo && inter.tam < 28 && /INTER/.test(inter.leitor), `a praça fechada com a sigla na vertical no topo, menor (${JSON.stringify(inter)})`);
  {
    const vazias = await p.locator('.prod-bloco:not(.recolhido) .prod-coluna.fina').evaluateAll((cs) => cs.map((c) => ({ fundo: getComputedStyle(c).backgroundColor, alto: c.getBoundingClientRect().height, cabeca: c.querySelector('h3').getBoundingClientRect().height })));
    assert.ok(vazias.every((v) => v.fundo === 'rgba(0, 0, 0, 0)' && v.cabeca < v.alto), `a coluna vazia sem o painel cinza até o pé, só o cabeçalho pintado (${JSON.stringify(vazias)})`);
    // e a praça fechada tem a altura do que mostra, sem o cartão vazio até o pé
    const fechada = await p.locator('.prod-bloco.recolhido[data-praca="INTER"]').evaluate((b) => ({ alto: b.getBoundingClientRect().height, area: b.parentElement.getBoundingClientRect().height }));
    assert.ok(fechada.alto < fechada.area * 0.7, `a praça fechada na altura do que mostra (${JSON.stringify(fechada)})`);
  }
  assert.deepEqual(await contasRecolhido(p, 'INTER'), [0, 0, 0], 'a fechada com o resumo das contagens');
  // a coluna vazia é fina (#239: toda, com e sem espaço); a com card, não
  const larguraDa = (praca, k) => coluna(p, praca, k).evaluate((c) => c.getBoundingClientRect().width);
  assert.ok((await larguraDa('SP', 'produzindo')) < 50, 'a Produzindo vazia é fina');
  assert.ok((await larguraDa('G5', 'produzindo')) > 100, 'a Produzindo com card, não');
  // as divisórias por dia no Entregue (#284: 7 dias): o Jogo Final, entregue ontem, e o Jogo Antigo, há 5 dias, recolhido
  assert.deepEqual(await diasDe(p, 'G5', 'entregue'), ['ontem', `${prazo(-5)} (recolhida, 1)`], 'as divisórias por dia no Entregue');

  // um bloco por praça (a que não tem nada também, na pilha), com as três colunas dentro dele
  // #282: os Filmes e os VTs são praças sem opção no Trello; #419: abertos com as praças, na ordem da Configuração
  assert.deepEqual(await p.locator('.prod-bloco').evaluateAll((fs) => fs.map((f) => f.dataset.praca)), ['RJ', 'INTER', 'VTS', 'G5', 'FILMES', 'SP']);
  assert.deepEqual(await p.locator('.prod-bloco[data-praca="SP"] .prod-coluna').evaluateAll((cs) => cs.map((c) => c.dataset.coluna)), ['entrada', 'produzindo', 'entregue']);
  assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="SP"] .prod-coluna-nome')), ['Entrada', 'Produzindo', 'Entregue']);
  // no topo do bloco, a sigla, o nome e o total da praça
  assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="SP"] .prod-bloco-topo').locator('.prod-sigla, .prod-nome, .prod-total')), ['SP', 'São Paulo', '3 produções']);
  await blocosLadoALado(p, largura);

  // a contagem de cada coluna
  assert.deepEqual(await contas(p, 'SP'), [3, 0, 0]);
  assert.deepEqual(await contas(p, 'G5'), [0, 1, 2]);
  assert.deepEqual(await contasRecolhido(p, 'RJ'), [0, 0, 0]);

  // #284: pelo dia em que entrou (as divisórias), o mais novo em cima; no mesmo dia, a ordem do prazo e, no mesmo prazo, a
  // ALTA primeiro, com o marca-texto da agenda
  assert.deepEqual(await diasDe(p, 'SP', 'entrada'), ['ontem', prazo(-2)]);
  assert.deepEqual(await claquetes(p, 'SP', 'entrada'), [`Festa na Praça ${dm(3)} SP`, `Show da Noite ${dm(3)} SP`, `Cozinha de Vó ${dm(1)} SP`]);
  const festa = cardDe(p, 'Festa na Praça');
  assert.equal(await festa.locator('.marca-texto').count(), 1);
  assert.equal(await cardDe(p, 'Show da Noite').locator('.marca-texto').count(), 0);
  // o card: a atração (do Roteiro enviado), as artes, o prazo
  assert.equal((await festa.locator('.prod-atracao').textContent()).trim(), 'Festa na Praça');
  assert.equal(await artesDoCard(festa), '1 arte');
  // #222: o prazo é só o definido; #217: sem ele, o card não mostra prazo nem a exibição (ficam no card aberto)
  assert.equal(await festa.locator('.prod-prazo, .prazo-exibe').count(), 0, 'sem prazo, nada de prazo nem de exibição no card');
  assert.equal(await p.locator('.prod-blocos').getByText('sem prazo').count(), 0, 'nada de "sem prazo"');
  // #210: o redator e o editor do Roteiro ligado; sem o Roteiro, nada. E nunca "ao ar"
  assert.deepEqual(await festa.locator('.prod-quem > span').evaluateAll((ss) => ss.map((x) => x.getAttribute('aria-label'))), ['Redator: Rita Sousa', 'Editor: Edu Lopes']);
  assert.equal(await cardDe(p, 'Show da Noite').locator('.prod-quem').count(), 0, 'sem o Roteiro, sem redator nem editor');
  assert.equal(await p.locator('.prod-card', { hasText: /ao ar/ }).count(), 0, 'nada de "ao ar"');
  assert.equal(await artesDoCard(cardDe(p, 'Show da Noite')), '3 artes');
  // os designers e o marcador de Produzindo
  const novela = cardDe(p, 'Novela Sinfonia');
  assert.equal(await designersDe(novela), 'Dora Lima, Enzo Prado');
  // #402: o marcador nas etiquetas do topo; em Produzindo, a lista das artes (a contagem no rótulo dela)
  assert.equal((await novela.locator('.prod-etiquetas-topo .prod-marcador').textContent()).trim(), 'Aguardando material');
  assert.equal(await novela.locator('.prod-lista-artes ul').getAttribute('aria-label'), '2 artes');
  await versoesNosCards(p, `computador ${largura}px`);

  // o Entregue: só os dos últimos 7 dias (#284), o mais antigo recolhido; a arquivada não aparece
  assert.deepEqual(await claquetes(p, 'G5', 'entregue'), [`Jogo Final ${dm(0)}`]);
  assert.doesNotMatch(await coluna(p, 'G5', 'entregue').locator('h3').textContent(), /últimos/, 'o topo do Entregue sem o rótulo dos dias');
  assert.equal(await cardDe(p, 'Jogo Antigo').count(), 0);
  assert.equal(await cardDe(p, 'RIO Show').count(), 0);

  // as sem card ficam no bloco delas, marcadas; o filme sem designer, no bloco dos filmes (#217), recolhido: a contagem
  assert.equal(await cardDe(p, 'Cozinha de Vó').locator('.prod-sem-card').count(), 1);
  assert.equal(await festa.locator('.prod-sem-card').count(), 0);
  assert.deepEqual(await claquetes(p, 'FILMES', 'entrada'), [`Filme da Tarde ${dm(4)}`], 'o filme sem designer no bloco dos filmes');
  assert.equal(await p.locator('.prod-bloco:not([data-praca="FILMES"])').locator('.prod-card', { hasText: 'Filme da Tarde' }).count(), 0, 'o filme não se repete na praça');

  await semRolagemDeLado(p, `computador ${nome}`);
  await capturar(p, `01-producoes-${largura}-${nome}`);
  await topoPreso(p, largura);

  // a releitura a cada minuto, como a agenda
  if (tema === 'light') {
    const antes = leituras.length;
    const releu = p.waitForRequest((r) => new URL(r.url()).pathname === '/api/producoes/por-praca', { timeout: 5000 });
    await p.clock.fastForward(61_000);
    await releu;
    assert.ok(leituras.length > antes, 'a tela se lê de novo depois de um minuto');
  }

  // os caminhos do topo (#156, #168, #180, #189, #210, #231): "Fila · Produções · Roteiros · Campanhas · Pauta da edição", com
  // as Produções abertas e as telas de todo mundo (#238) por último, sem a bolinha (#335) e sem o "De todo mundo"
  const caminhos = p.locator('.barra-topo nav.caminhos-do-topo');
  assert.deepEqual((await caminhos.locator('a').evaluateAll((as) => as.map((a) => a.getAttribute('aria-label')))).slice(0, 6), ['Hoje', 'Fila', 'Produções', 'Campanhas', 'Roteiros', 'Pauta da edição']);
  assert.equal(await caminhos.locator('[aria-current="page"]').getAttribute('aria-label'), 'Produções', 'as Produções são o caminho atual');
  assert.equal(await caminhos.locator(':scope > :not(a)').count(), 0, 'sem a bolinha separadora (#335): só os caminhos');
  assert.equal(await caminhos.locator('.topo-campanhas + .topo-roteiros + .topo-pauta').count(), 1, 'os Roteiros e a Pauta logo depois das Campanhas');
  assert.equal(await p.locator('.barra-topo', { hasText: /de todo mundo/i }).count(), 0, 'sem o "De todo mundo"');
  // a volta para a Agenda, com o topo parado
  await p.locator('.barra-topo .topo-agenda').click();
  await p.locator('.barra-topo .topo-agenda[aria-current="page"]').waitFor();
  await topoParado(p, naFila, `${largura}: das Produções para a fila`);
  assert.equal(hash(p), '#/designer');

  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(chamadasAoTrello, [], 'nenhum pedido ao Trello pelo servidor');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok: computador ${nome} (${largura}px): os blocos lado a lado, na largura toda, cada praça rolando sozinha (a quina redonda), as colunas com a contagem, os cards na ordem do prazo (sem o "sem prazo" e sem a exibição, #217), o redator e o editor, o Entregue recente`);
}

async function noTablet(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPad Mini'], colorScheme: 'light' });
  await p.locator('.prod-bloco').first().waitFor();
  await quieta(p);
  // #210: abre com o que cabe; #412: todas as praças com Produção abertas, com a área rolando para o lado
  assert.deepEqual(await recolhidos(p), ['RJ', 'INTER'], 'tablet: todas as praças com Produção abertas');
  // #419: os Filmes abertos com a G5 e o SP
  await p.waitForFunction(() => document.querySelectorAll('.prod-bloco:not(.recolhido)').length === 3);
  await quieta(p);
  await p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = 0));
  const m = await medidasDosBlocos(p);
  assert.equal(new Set(m.blocos.map((b) => b.top)).size, 1, 'tablet: os blocos lado a lado');
  assert.ok(m.blocos[0].right <= m.area.right + 1, `tablet: cabe um bloco inteiro (${m.blocos[0].width}px em ${m.largura}px)`);
  assert.ok(m.rolaDeLado > 0, 'tablet: a área rola para o lado entre as praças');
  const topos = await p.locator('.prod-bloco[data-praca="G5"] .prod-coluna').evaluateAll((cs) => cs.map((c) => Math.round(c.getBoundingClientRect().top)));
  assert.equal(new Set(topos).size, 1, 'tablet: no bloco, as colunas lado a lado');
  assert.deepEqual(await passamDaBorda(p), [], 'tablet: nada passa da borda do card');
  await versoesNosCards(p, 'tablet');
  await semRolagemDeLado(p, 'tablet');
  await capturar(p, '02-producoes-tablet');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: tablet: um bloco inteiro à vista, a área rola para o lado entre as praças');
}

/**
 * #210: a tela abre com o que couber expandido (nunca toda fechada: a recolhida também abre quando há lugar, e a não
 * recolhida vem primeiro), e com espaço os cards de uma coluna ficam em grade, sem esticar.
 */
async function oQueCabeEAGrade(navegador, url, api) {
  const preferir = (recolhidos) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': recolhidos, 'producoes.ordem': [] }) });
  // todas recolhidas (também os filmes e os VTs, #217): abre com as que cabem (a 1440 px, duas, com os fechados ao lado)
  await preferir(['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'INTER']);
  let a = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
  await a.p.locator('.prod-bloco').first().waitFor();
  // (#284: o RJ e o INTER, sem Produção, não abrem: ficam na pilha)
  assert.deepEqual(await recolhidos(a.p), ['RJ', 'INTER'], 'todas recolhidas: a tela abre com o que cabe, nunca toda fechada');
  await a.ctx.close();
  // a 1440 px cabem duas; as não recolhidas (os Filmes e o SP) vêm primeiro
  await preferir(['G5', 'INTER', 'VTS']);
  a = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } });
  await a.p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(a.p), ['G5', 'RJ', 'INTER'], '1440 px: as duas que cabem, as não recolhidas primeiro');
  assert.deepEqual(await a.p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['FILMES', 'SP'], '1440 px: abertas as não recolhidas');
  assert.ok(await a.p.locator('.prod-blocos').evaluate((x) => x.scrollWidth <= x.clientWidth + 1), '1440 px: o que abriu cabe, sem rolar para o lado');
  assert.deepEqual(a.erros, []);
  await a.ctx.close();
  // a grade: com o SP sozinho aberto a 1920 px, os cards da Entrada lado a lado, cada um entre o mínimo e o dobro
  await preferir([]);
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await p.locator('.prod-bloco').first().waitFor();
    for (const praca of ['G5', 'FILMES']) if (await p.locator(`.prod-bloco[data-praca="${praca}"] .prod-recolher`).count()) await p.locator(`.prod-bloco[data-praca="${praca}"] .prod-recolher`).click();
    await p.waitForFunction(() => document.querySelectorAll('.prod-bloco:not(.recolhido)').length === 1);
    await quieta(p);
    const grade = await coluna(p, 'SP', 'entrada').locator('.prod-card').evaluateAll((cs) => cs.map((c) => ({ top: Math.round(c.getBoundingClientRect().top), w: Math.round(c.getBoundingClientRect().width) })));
    // #454: a coluna tem largura fixa pelo tamanho (médio = 260 px): cabe um card por linha, sem esticar com a sobra da tela
    assert.ok(grade.length >= 2 && grade[0].top < grade[1].top && grade.every((c) => c.w >= 236 && c.w <= 472), `a largura é fixa, os cards cheios na coluna, nem apertados nem largos (${JSON.stringify(grade)})`);
    assert.deepEqual(await passamDaBorda(p), [], 'na grade, nada passa da borda do card');
    await capturar(p, `03-producoes-grade-${nome}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  await preferir([]);
  console.log('ok: #210: abre com o que cabe (nunca toda fechada, a não recolhida primeiro) e, com espaço, os cards em grade');
}

async function noCelular(navegador, url, tema, chamadasAoTrello) {
  const nome = tema === 'dark' ? 'escuro' : 'claro';
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
  await p.locator('.prod-bloco').first().waitFor();
  assert.equal(await fundoEscuro(p), tema === 'dark');
  // as praças uma embaixo da outra, e as etapas de cada uma também
  const blocos = await p.locator('.prod-bloco').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom })));
  assert.ok(blocos.every((b, i) => i === 0 || blocos[i - 1].bottom <= b.top), 'no celular, as praças uma embaixo da outra');
  const caixas = await p.locator('.prod-bloco[data-praca="SP"] .prod-coluna').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect()).map((r) => ({ top: r.top, bottom: r.bottom, left: Math.round(r.left) })));
  assert.equal(caixas.length, 3);
  assert.ok(caixas[0].bottom <= caixas[1].top && caixas[1].bottom <= caixas[2].top, 'no celular, Entrada, Produzindo e Entregue uma embaixo da outra');
  assert.equal(new Set(caixas.map((c) => c.left)).size, 1);
  assert.deepEqual(await claquetes(p, 'SP', 'entrada'), [`Festa na Praça ${dm(3)} SP`, `Show da Noite ${dm(3)} SP`, `Cozinha de Vó ${dm(1)} SP`], 'pelo dia em que entrou (#284)');
  await versoesNosCards(p, `celular ${nome}`);
  await semRolagemDeLado(p, `celular ${nome}`);
  await capturar(p, `03-producoes-celular-${nome}`);
  // #167: rolada, no celular (a página rola; o cabeçalho da coluna não fica preso ali)
  if (CAPTURAS) {
    await p.evaluate(() => scrollTo(0, 700));
    await p.waitForTimeout(300);
    await p.screenshot({ path: join(CAPTURAS, `03b-producoes-celular-${nome}-rolada.png`) });
    await p.evaluate(() => scrollTo(0, 0));
  }
  assert.deepEqual(aoTrello, []);
  assert.deepEqual(chamadasAoTrello, []);
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log(`ok: celular ${nome}: as etapas uma embaixo da outra, sem rolar para o lado`);
}

async function entradaNoCelular(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, devices['iPhone 13'], '');
  const entrada = p.locator('.barra-topo .topo-producoes');
  await entrada.waitFor();
  assert.equal(await entrada.locator('.caminho-nome').isVisible(), false, 'no celular, só o ícone');
  await semRolagemDeLado(p, 'fila no celular');
  await entrada.tap();
  await p.locator('.prod-bloco').first().waitFor();
  assert.equal(hash(p), '#/designer/producoes');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: celular: a entrada no topo da fila (o ícone) abre a tela de produções');
}

/** O que o servidor escreveu no Trello: "MÉTODO /caminho ?consulta" (sem a chave e o token). */
const escrito = (u, metodo) => {
  const url = new URL(u);
  const consulta = [...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token').map(([k, v]) => `${k}=${v}`).join('&');
  return `${metodo} ${url.pathname.replace(/^\/1/, '')}${consulta ? ` ?${consulta}` : ''}`;
};
/** Os designers do card: na linha, os nomes; no card da C3 (#402), as bolinhas (o nome de cada uma). */
const designersDe = async (c) => {
  if (await c.locator('.prod-designers').count()) return (await c.locator('.prod-designers').textContent()).trim();
  return (await c.locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs.flatMap((b) => (b.classList.contains('prod-bolinha-resto') ? b.title.split(', ') : [b.getAttribute('aria-label').replace(/ \(você\)$/, '')])))).join(', ');
};
/** A contagem das artes do card: a linha ("3 artes") ou, em Produzindo (#402), o rótulo da lista das artes. */
const artesDoCard = async (c) => ((await c.locator('.prod-lista-artes ul').count()) ? c.locator('.prod-lista-artes ul').getAttribute('aria-label') : (await c.locator('.prod-artes').textContent()).trim());
/** Espera a contagem das artes do card (a linha ou o rótulo da lista, #402). */
const esperarAsArtes = (c, texto) => c.locator(`.prod-lista-artes ul[aria-label="${texto}"]`).or(c.locator('.prod-artes', { hasText: texto })).waitFor();
/** A mudança a caminho: o botão desligado ou, sem os botões (#402), o card ocupado. */
/** O anexo já guardado no card aberto (o que ainda está subindo, o "guardando…", fica de fora: #411). */
const ANEXO_GUARDADO = '.cu-anexo:not(.subindo)';
const INDO = '.prod-mudar:disabled, .prod-pegar:disabled, .prod-card[aria-busy="true"]';
/** #402: mudar a etapa do card como a tela deixa: com as setas (o celular, a Lista), o botão; sem elas (o computador), o
    "+" pega da Entrada para Produzindo, e as outras vão com ← e → no card em foco. */
async function mudarNoCard(p, c, para) {
  // sem o destino, o do botão único: da Entrada, Produzindo; do Entregue, a volta para a Entrada
  para ??= { entrada: 'produzindo', entregue: 'entrada' }[await c.getAttribute('data-etapa')];
  if (await c.locator('.prod-mudar').count()) return c.locator(`.prod-mudar.${{ produzindo: 'produzir', entregue: 'entregar', entrada: 'voltar' }[para]}`).click();
  if (para === 'produzindo' && (await c.locator('.prod-pegar').count())) return c.locator('.prod-pegar').click();
  const ordem = ['entrada', 'produzindo', 'entregue'];
  await c.focus();
  await p.keyboard.press(ordem.indexOf(para) > ordem.indexOf(await c.getAttribute('data-etapa')) ? 'ArrowRight' : 'ArrowLeft');
}

/** As chamadas ao Trello sem as leituras do checklist do card (#255: o espelho da entrega lê o checklist antes de
    marcar; ler pode, e as escritas continuam conferidas uma a uma). */
// a leitura do checklist do card (#255), que desde o #297 é a do card com o checklist (e o "fora do Trello")
const ehLeituraDoChecklist = (c) => c.startsWith('GET ') && (/\/checklists\?/.test(c) || /\/cards\/[0-9a-f]{24}\?fields=closed(%2CidBoard)?&checklists=all/.test(c));
// #348: o Entregar lê as posições dos cards da lista de destino (uma leitura só) para pôr o card em 2º
const ehLeituraDaLista = (c) => /^GET \S*\/1\/lists\/[^/]+\/cards\?/.test(c);
const leiturasDaLista = (chamadas) => chamadas.filter(ehLeituraDaLista).map((c) => new URL(c.slice(4)).pathname.replace(/^\/1/, ''));
const semAsLeituras = (chamadas) => chamadas.filter((c) => !ehLeituraDoChecklist(c) && !ehLeituraDaLista(c));

async function osBotoes(navegador, url, chamadasAoTrello) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.prod-bloco').first().waitFor();
  assert.equal(await p.locator('.prod-sem-ligacao').count(), 0, 'a Lia está ligada a um designer');
  // #402: no computador, sem as setas nem o "Produzir" (o card muda arrastando e com ← e →): o "+" pega da Entrada e
  // entra junto em Produzindo; no Entregue, nada (as setas do celular ficam em noCelular)
  assert.equal(await p.locator('.prod-blocos .prod-mudar').count(), 0, 'no computador, sem as setas');
  assert.deepEqual(await coluna(p, 'SP', 'entrada').locator('.prod-pegar').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace(/ \d.*$/, ''))), ['Pegar Festa na Praça', 'Pegar Show da Noite', 'Pegar Cozinha de Vó']);
  assert.deepEqual(await coluna(p, 'G5', 'produzindo').locator('.prod-pegar').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label').replace(/ \d.*$/, ''))), ['Entrar junto em Novela Sinfonia']);
  assert.equal(await coluna(p, 'G5', 'entregue').locator('.prod-pegar').count(), 0, 'no Entregue, sem o "+"');

  // "Produzir": o card vai para Produzindo com a Lia; no Trello, a Lia entra no card (o card fica na lista). A Produzindo,
  // fina, se abre deslizando (#159), e o card desliza para ela
  const produzindoSP = coluna(p, 'SP', 'produzindo');
  assert.ok((await produzindoSP.evaluate((c) => c.getBoundingClientRect().width)) < 50, 'a Produzindo do SP, vazia, é fina');
  await gravarMovimento(p);
  await mudarNoCard(p, cardDe(p, 'Festa na Praça'), 'produzindo');
  await p.waitForTimeout(350);
  const aberta = await produzindoSP.evaluate((c) => c.getBoundingClientRect().width);
  const abrindo = await movimento(p);
  assert.ok(abrindo.includes('transição grid-template-columns prod-colunas') && aberta > 100, `com o Produzir, a Produzindo se abre deslizando (${abrindo} → ${aberta}px)`);
  assert.ok(abrindo.some((m) => m.startsWith('deslize card Festa na Praça')), `o card desliza para a Produzindo (${abrindo})`);
  await coluna(p, 'SP', 'produzindo').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
  assert.deepEqual(await contas(p, 'SP'), [2, 1, 0]);
  assert.equal(await designersDe(cardDe(p, 'Festa na Praça')), 'Lia Moraes');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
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

  // voltar para a Entrada: de Produzindo (a Lia não estava: os outros ficam) e de Entregue (o card sai da saída)
  await mudarNoCard(p, cardDe(p, 'Novela Sinfonia'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  assert.equal(await designersDe(cardDe(p, 'Novela Sinfonia')), 'Dora Lima, Enzo Prado');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  await mudarNoCard(p, cardDe(p, 'Jogo Final'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  // #362: a ida à entrada põe o card em 2º (entre o 1º, na pos 4096, e o 2º, na 8192), com as posições lidas uma vez
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/entradaG5/cards'], 'o Voltar de Entregue lê a entrada uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`DELETE /cards/${card(4)}/idMembers/membroLia`, `PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`, `DELETE /cards/${card(5)}/idMembers/membroLia`]);
  // #362: desfazer a volta de Entregue devolve o card à saída também em 2º (a saída do G5 está vazia: vai para o fim)
  const caixinhaDaVolta = p.locator('.desfazer', { hasText: 'Jogo Final' });
  await caixinhaDaVolta.waitFor();
  await caixinhaDaVolta.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/saidaG5/cards'], 'o desfazer da volta lê a saída uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(5)} ?idList=saidaG5&pos=bottom`]);
  await mudarNoCard(p, cardDe(p, 'Jogo Final'), 'entrada');
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`, `DELETE /cards/${card(5)}/idMembers/membroLia`]);

  // a Produção sem card: só no PROMeiro
  await mudarNoCard(p, cardDe(p, 'Cozinha de Vó'), 'produzindo');
  await coluna(p, 'SP', 'produzindo').locator('.prod-card', { hasText: 'Cozinha de Vó' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(chamadasAoTrello, [], 'a Produção sem card não vai ao Trello');

  // recarregada, a tela mostra o que o PROMeiro guardou
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await claquetes(p, 'SP', 'produzindo'), [`Cozinha de Vó ${dm(1)} SP`, `Festa na Praça ${dm(3)} SP`]);
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  console.log('ok: os botões: Produzir, Voltar para a Entrada (de Produzindo e de Entregue), a recusa do Trello desfeita na tela, a sem card só no PROMeiro');

  // #382: "Entregar" com arte faltando entrega sem aviso (Entregue vale como pronto): o card vai para Entregue e, no
  // Trello, só para a saída da praça; o checklist do card não é marcado
  const festaNoSP = cardDe(p, 'Festa na Praça');
  // #402: em Produzindo, a lista das artes (a contagem no rótulo dela)
  assert.equal(await festaNoSP.locator('.prod-lista-artes ul').getAttribute('aria-label'), '1 arte');
  await mudarNoCard(p, festaNoSP, 'entregue');
  await coluna(p, 'SP', 'entregue').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
  // o card entregue não mostra a contagem (#402: numa linha só, sem as artes)
  assert.equal(await cardDe(p, 'Festa na Praça').locator('.prod-artes, .prod-lista-artes').count(), 0);
  // #348: o card vai em 2º na saída do SP (entre o 1º, na pos 16384, e o 2º, na 32768), com as posições lidas uma vez
  assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/saidaSP/cards'], 'o Entregar lê a saída uma vez');
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(2)} ?idList=saidaSP&pos=24576`]);
  // #382: o card aberto da entregue, sem a contagem das artes, na visão da designer e na do editor
  await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
  const abertaDaFesta = p.getByRole('dialog');
  await abertaDaFesta.locator('.cu-secao, section').first().waitFor();
  await p.waitForTimeout(600);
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
    await outro.p.locator('.prod-bloco').first().waitFor();
    await abrirAsPracas(outro.p, ['SP'], quem.includes('celular'));
    await cardDe(outro.p, 'Festa na Praça').locator('.prod-claquete').click();
    await outro.p.getByRole('dialog').locator('.cu-secao, section').first().waitFor();
    await outro.p.waitForTimeout(600);
    await capturarOCard(outro.p, `card-382-${quem}`);
    await outro.ctx.close();
  }
  // abrir o card só lê o checklist dele (#255)
  assert.deepEqual(chamadasAoTrello.splice(0).filter((c) => !c.startsWith('GET ')), [], 'abrir o card não escreve no Trello');
  // a sem card, sem a lista de artes: entregue direto, sem aviso, só no PROMeiro
  await mudarNoCard(p, cardDe(p, 'Cozinha de Vó'), 'entregue');
  await coluna(p, 'SP', 'entregue').locator('.prod-card', { hasText: 'Cozinha de Vó' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(chamadasAoTrello, [], 'a entrega sem card não vai ao Trello');
  assert.deepEqual(await contas(p, 'SP'), [1, 0, 2]);
  // as divisórias por dia: as duas, entregues hoje
  assert.deepEqual(await textos(coluna(p, 'SP', 'entregue').locator('.prod-dia-nome')), ['hoje']);
  await capturar(p, '09-producoes-entregues');
  // recarregada, as duas ficam no Entregue
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await claquetes(p, 'SP', 'entregue'), [`Cozinha de Vó ${dm(1)} SP`, `Festa na Praça ${dm(3)} SP`]);
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: Entregar: sem aviso de arte faltando e sem a contagem no entregue (#382), o card na saída da praça, a sem card só no PROMeiro');

  // no celular, os botões no tamanho do dedo
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.prod-bloco').first().waitFor();
  await quieta(cel.p);
  const alturas = await cel.p.locator('.prod-mudar').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
  assert.ok(alturas.length > 0 && alturas.every((h) => h >= DEDO), `no celular, os botões têm 44px (${alturas})`);
  await semRolagemDeLado(cel.p, 'celular com os botões');
  await capturar(cel.p, '06-producoes-celular-botoes');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: celular: os botões com 44px');

  // quem não está ligado a um designer: vê a tela, sem os botões, e a explicação
  const rui = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await rui.p.locator('.prod-bloco').first().waitFor();
  assert.match(await rui.p.locator('.prod-sem-ligacao').textContent(), /cadastro de designer.*administrador/s);
  assert.equal(await rui.p.locator('.prod-mudar, .prod-pegar').count(), 0, 'sem os botões e sem o "+"');
  await capturar(rui.p, '07-producoes-sem-ligacao');
  assert.deepEqual(rui.erros, []);
  await rui.ctx.close();
  console.log('ok: sem a ligação com o designer: a tela sem os botões, com a explicação');
}

/** Arrasta o card até a coluna com o mouse (o arrastar do navegador); `antes` olha a tela com o card no ar. */
async function arrastar(p, cardLoc, destino, antes = async () => {}) {
  const pega = await cardLoc.locator('.prod-claquete').boundingBox();
  await cardLoc.locator('.prod-claquete').hover();
  await p.mouse.down();
  // o card sai do lugar e a Produzindo vazia se abre (#159): o destino é medido depois que ela se abriu
  await p.mouse.move(pega.x + pega.width / 2 + 12, pega.y + pega.height / 2 + 4, { steps: 2 });
  await p.waitForTimeout(280);
  const caixa = await destino.boundingBox();
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + Math.min(caixa.height / 2, 60), { steps: 8 });
  await antes();
  await p.mouse.up();
}
const calmo = (p) => p.waitForFunction((s) => !document.querySelector(s), INDO);

async function arrastarEDesfazer(navegador, url, chamadasAoTrello, trelloFalso) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.prod-bloco').first().waitFor();
  chamadasAoTrello.splice(0);
  const novela = () => cardDe(p, 'Novela Sinfonia');
  assert.equal(await novela().getAttribute('draggable'), 'true', 'no computador, o card se arrasta');
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);

  // arrastar da Entrada para Produzindo é pegar: no ar, só as colunas do bloco dele para onde ele pode ir ficam marcadas.
  // A Produzindo, fina, se abre ao começar o arrasto (#159), e o contorno da coluna-alvo fica por cima do nome dela
  const produzindoG5 = coluna(p, 'G5', 'produzindo');
  assert.ok(await produzindoG5.evaluate((c) => c.classList.contains('fina') && c.getBoundingClientRect().width < 50), 'a Produzindo vazia, fina');
  await arrastar(p, novela(), produzindoG5, async () => {
    assert.ok(await produzindoG5.evaluate((c) => !c.classList.contains('fina') && c.getBoundingClientRect().width > 100), 'com o card no ar, a Produzindo se abre');
    const contorno = await produzindoG5.evaluate((c) => {
      const depois = getComputedStyle(c, '::after');
      const h3 = getComputedStyle(c.querySelector('h3'));
      return { sombra: depois.boxShadow, camada: Number(depois.zIndex) >= Number(h3.zIndex), cobre: depois.position === 'absolute' && depois.top === '0px' };
    });
    assert.ok(/inset/.test(contorno.sombra) && contorno.camada && contorno.cobre, `o contorno da coluna-alvo por cima do nome, sem corte (${JSON.stringify(contorno)})`);
    const marcadas = await p.locator('.prod-coluna.aceita').evaluateAll((cs) => cs.map((c) => `${c.closest('.prod-bloco').dataset.praca} ${c.dataset.coluna}${c.classList.contains('sobre') ? ' (sobre)' : ''}`));
    assert.deepEqual(marcadas, ['G5 produzindo (sobre)', 'G5 entregue']);
    await capturar(p, '10-producoes-arrastando');
  });
  await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.equal(await designersDe(novela()), 'Dora Lima, Enzo Prado, Lia Moraes');
  assert.deepEqual(chamadasAoTrello.splice(0), [`POST /cards/${card(4)}/idMembers ?value=membroLia`]);
  assert.equal(await p.locator('.prod-coluna.aceita').count(), 0, 'solto, nenhuma coluna fica marcada');
  // soltar fora não deixa a Produzindo aberta: vazia de novo (depois do desfazer), ela se recolhe
  // a caixinha de desfazer
  const caixinha = p.locator('.desfazer');
  await caixinha.waitFor();
  assert.match(await caixinha.locator('.desfazer-texto').textContent(), /Produzindo Novela Sinfonia/);
  // #171: a caixinha única: o "Desfazer" em texto sublinhado, o × e o trilho do tempo de 8 s, encolhendo
  const forma = await caixinha.evaluate((c) => {
    const b = c.querySelector('.desfazer-botao');
    const t = c.querySelector('.desfazer-trilho');
    const a = t?.getAnimations()[0];
    return { sublinhado: getComputedStyle(b).textDecorationLine, fundo: getComputedStyle(b).backgroundColor, fechar: !!c.querySelector('.desfazer-fechar[aria-label="Fechar"]'), duracao: a?.effect?.getTiming().duration, altura: t?.getBoundingClientRect().height };
  });
  assert.equal(forma.sublinhado, 'underline', 'o Desfazer é texto sublinhado');
  assert.equal(forma.fundo, 'rgba(0, 0, 0, 0)', 'o Desfazer não é botão cheio');
  assert.ok(forma.fechar, 'a caixinha tem o ×');
  assert.equal(forma.duracao, 8000, 'o trilho do tempo leva 8 s');
  assert.equal(forma.altura, 2, 'o trilho é um fio de 2 px');
  // #171: o seu card: a Lia pegou, o card fica tingido de --ultra, como a sua linha na Pauta; #299: sem o "você", o
  // nome dela na cor de destaque (a mesma do "você" de antes, --ultra-tinta), e o dos outros na tinta de sempre
  assert.ok(await novela().evaluate((c) => c.classList.contains('seu')), 'o card que a Lia pegou é o dela');
  assert.equal(await p.locator('.prod-card .voce-a-mao').count(), 0, 'o card não leva o "você"');
  // #402: com três designers, só as bolinhas (sem os nomes); a dela diz "você" na dica
  assert.ok((await novela().locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs.map((b) => b.title))).includes('Lia Moraes (você)'), 'a bolinha da Lia diz "você"');
  assert.equal(await p.locator('.prod-card:not(.seu) .prod-nome-seu').count(), 0, 'o card dos outros sem a cor');
  const fundos = await novela().evaluate((c) => [getComputedStyle(c).backgroundColor, getComputedStyle(c.closest('.prod-coluna').querySelector('.prod-card:not(.seu)') ?? document.body).backgroundColor]);
  assert.notEqual(fundos[0], fundos[1], 'o seu card tem o fundo tingido');
  assert.equal(await p.locator('.prod-card.seu').count(), await p.locator('.prod-card', { has: p.locator('.cu-bolinha[title="Lia Moraes (você)"]') }).count(), 'só os cards da Lia');
  await capturar(p, '11-producoes-desfazer');
  // "Desfazer": o card volta para a Entrada, e no Trello a Lia sai do card
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await caixinha.waitFor({ state: 'detached', timeout: 2000 });
  await calmo(p);
  assert.equal(await designersDe(novela()), 'Dora Lima, Enzo Prado');
  assert.deepEqual(chamadasAoTrello.splice(0), [`DELETE /cards/${card(4)}/idMembers/membroLia`]);
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1], 'o desfeito fica depois de recarregar');
  assert.ok(await produzindoG5.evaluate((c) => c.classList.contains('fina')), 'vazia de novo, a Produzindo se recolhe');

  // soltar no bloco de outra praça não muda nada
  await arrastar(p, novela(), coluna(p, 'SP', 'produzindo'), async () => {
    assert.equal(await coluna(p, 'SP', 'produzindo').evaluate((c) => c.classList.contains('aceita')), false);
  });
  await p.waitForTimeout(300);
  assert.deepEqual(await contas(p, 'G5'), [2, 0, 1]);
  assert.deepEqual(chamadasAoTrello, [], 'soltar fora do bloco não vai ao Trello');

  // arrastar da Entrada para Entregue, com arte faltando: entrega sem aviso (#382), e nada é marcado no checklist
  await arrastar(p, novela(), coluna(p, 'G5', 'entregue'));
  await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.equal(await p.locator('[aria-label="Arte faltando no checklist"]').count(), 0, 'nenhum aviso de arte faltando');
  // #348: a saída do G5 está vazia: o card vai para o fim
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(4)} ?idList=saidaG5&pos=bottom`]);
  assert.match(await caixinha.locator('.desfazer-texto').textContent(), /Novela Sinfonia .* foi entregue/);
  // desfazer a entrega: o card volta para a entrada da praça (#362: em 2º), sem desmarcar nada
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await calmo(p);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`PUT /cards/${card(4)} ?idList=entradaG5&pos=6144`]);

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
  assert.equal(await designersDe(jogo()), 'Dora Lima, Lia Moraes');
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
  console.log('ok: arrastar: pegar e entregar da Entrada (sem aviso, #382), só as colunas do bloco; desfazer na hora (também depois de recarregar), e a recusa do Trello desfeita na tela');

  // no celular, o card não se arrasta: os botões, e a caixinha de desfazer com 44px
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await cel.p.locator('.prod-card').evaluateAll((cs) => cs.filter((c) => c.draggable).length), 0, 'no celular, nenhum card se arrasta');
  await cardDe(cel.p, 'Jogo Final').locator('.prod-mudar.voltar').tap();
  await coluna(cel.p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  const caixa = cel.p.locator('.desfazer');
  await caixa.waitFor();
  assert.match(await caixa.textContent(), /Jogo Final .* voltou para a Entrada/);
  await quieta(cel.p);
  const alturas = await caixa.locator('button').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
  assert.ok(alturas.length === 2 && alturas.every((h) => h >= DEDO), `no celular, os botões da caixinha têm 44px (${alturas})`);
  await semRolagemDeLado(cel.p, 'celular com a caixinha de desfazer');
  await capturar(cel.p, '12-producoes-celular-desfazer');
  await caixa.getByRole('button', { name: 'Desfazer' }).tap();
  await coluna(cel.p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
  await calmo(cel.p);
  assert.deepEqual(chamadasAoTrello.splice(0), [`DELETE /cards/${card(5)}/idMembers/membroLia`, `POST /cards/${card(5)}/idMembers ?value=membroLia`]);
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: celular: sem arrastar, a mudança pelos botões e a caixinha de desfazer com 44px');
}

/** Os blocos recolhidos, na ordem da tela. */
/** As praças recolhidas (os blocos dos filmes e dos VTs, #217, ficam de fora: são conferidos à parte). */
const recolhidos = (p) => p.locator('.prod-bloco.recolhido:not([data-sem-opcao])').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
/** As contagens do bloco recolhido: Entrada, Produzindo e Entregue. */
const contasRecolhido = async (p, praca) => (await textos(p.locator(`.prod-bloco[data-praca="${praca}"] .prod-contas-recolhido .prod-conta`))).map(Number);

async function recolherEAbrir(navegador, url, chamadasAoTrello, db) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.prod-bloco').first().waitFor();
  // #419: os Filmes e os VTs abrem com as praças; aqui a pessoa já os recolheu (a pilha e o "abre com o que cabe" são
  // os deste cenário)
  assert.equal(await p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': ['FILMES', 'VTS'] }) })).status), 200);
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  chamadasAoTrello.splice(0);
  // #284: o RJ e o INTER, sem Produção, ficam na pilha; a 1600 px cabem duas abertas (os Filmes por último)
  assert.deepEqual(await recolhidos(p), ['RJ', 'INTER'], 'sem escolha, as que cabem abertas');
  const g5 = await contas(p, 'G5');
  // (o recolher guarda os recolhidos e a ordem, cada um no seu pedido)
  const guardou = () => p.waitForRequest((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.method() === 'PUT' && /producoes\.recolhidos/.test(r.postData() ?? ''));

  // recolher o G5: vai para a pilha, com a sigla e as contagens; o SP fica com a largura
  let gravou = guardou();
  await p.getByRole('button', { name: 'Recolher o bloco G5' }).click();
  assert.deepEqual(JSON.parse((await gravou).postData()), { 'producoes.recolhidos': ['G5', 'FILMES', 'VTS', 'RJ', 'INTER'] });
  assert.deepEqual(await recolhidos(p), ['G5', 'RJ', 'INTER']);
  assert.deepEqual(await contasRecolhido(p, 'G5'), g5, 'o recolhido mostra a contagem de cada coluna');
  assert.deepEqual(await contasRecolhido(p, 'RJ'), [0, 0, 0]);
  assert.equal((await p.locator('.prod-bloco[data-praca="G5"] .prod-sigla').textContent()).trim(), 'G5');
  assert.equal(await p.locator('.prod-bloco[data-praca="G5"] .prod-card').count(), 0, 'o recolhido não mostra os cards');
  await quieta(p);
  const m = await medidasDosBlocos(p);
  const naPilha = await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().width));
  assert.ok(naPilha.every((w) => w < 100), `o recolhido é uma coluna estreita (${naPilha}px)`);
  assert.ok(m.rolaDeLado <= 1, `com a pilha, os blocos cabem sem rolar para o lado (${m.rolaDeLado}px)`);
  // #454: a praça tem a largura das suas colunas e não estica; a sobra fica à direita
  assert.ok(m.blocos.at(-1).right <= m.area.right + 1 && m.blocos.at(-1).width > 300, `o aberto fica com a largura das colunas, sem esticar (${m.blocos.at(-1).width}px)`);
  await capturar(p, '13-producoes-recolhidos');

  // recarregada (#210): a tela abre com o que cabe, e a 1600 px cabem duas; o SP (o não recolhido) vem primeiro e o G5,
  // recolhido, abre porque há lugar (o servidor guardou: o recolher diz quem fica de fora quando falta lugar)
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(p), ['RJ', 'INTER'], 'depois de recarregar, abre com o que cabe');
  assert.deepEqual(await p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['SP', 'G5'], 'na ordem guardada');
  // a outra pessoa vê as de sempre
  const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await outra.p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(outra.p), ['RJ', 'INTER'], 'a outra pessoa vê as de sempre');
  await outra.ctx.close();
  // no celular (outro aparelho), o recolhido é uma linha só, com a sigla e as contagens, na pilha em cima
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await recolhidos(cel.p), ['RJ', 'INTER'], 'no celular, as com Produção abertas');
  const linha = await cel.p.locator('.prod-bloco[data-praca="INTER"]').evaluate((b) => b.getBoundingClientRect().height);
  assert.ok(linha < 80, `no celular, o recolhido é uma linha (${linha}px)`);
  await quieta(cel.p);
  const toque = await cel.p.locator('.prod-bloco[data-praca="INTER"] .prod-mostrar').evaluate((b) => b.getBoundingClientRect().height);
  assert.ok(toque >= DEDO, `no celular, o botão de mostrar tem 44px (${toque})`);
  await semRolagemDeLado(cel.p, 'celular com os recolhidos');
  await capturar(cel.p, '14-producoes-celular-recolhidos');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();

  // #159, no máximo 3 abertas; #412: no computador, sem o limite: com o RJ com uma Produção (fictícia), abrir a quarta
  // não fecha nenhuma, e ela desliza para o lugar
  const agoraIso = new Date().toISOString();
  db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, entrada_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').run('f284-rj', `RIO Manhã ${dm(3)}`, 'RJ', 'entrada', '[]', '["HOJE"]', ha(1), agoraIso, agoraIso);
  try {
    await p.reload();
    await p.locator('.prod-bloco').first().waitFor();
    await quieta(p);
    await abrirAsPracas(p, ['FILMES']);
    await quieta(p);
    assert.deepEqual(await p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['FILMES', 'SP', 'G5'], 'a que abriu vem primeiro');
    gravou = guardou();
    await gravarMovimento(p);
    await p.locator('.prod-bloco[data-praca="RJ"]').click();
    const pedido = JSON.parse((await gravou).postData())['producoes.recolhidos'];
    assert.ok(!pedido.includes('SP') && !pedido.includes('RJ'), `guardou só a INTER recolhida (${pedido}; ${await recolhidos(p)})`);
    await quieta(p);
    assert.deepEqual(await recolhidos(p), ['INTER'], '#412: abrir a quarta não fecha nenhuma');
    const abrindo = await movimento(p);
    assert.ok(abrindo.includes('deslize bloco RJ'), `a que abre desliza para o lugar (${abrindo})`);
    assert.equal(await p.locator('.prod-blocos > .prod-bloco').count(), 4, '#412: as quatro abertas, lado a lado');
    await capturar(p, '13b-producoes-quatro-abertas');
  } finally {
    db.prepare("DELETE FROM producoes WHERE id = 'f284-rj'").run();
  }
  await p.reload();
  await p.locator('.prod-bloco[data-praca="G5"]:not(.recolhido)').waitFor();
  await p.waitForTimeout(300);
  console.log('ok: recolher: a pilha com a sigla e as contagens, guardada por pessoa (recarregar, outro aparelho); #412: abrir a quarta não fecha nenhuma');

  // abrir a Produção (#160: o card aberto no centro): a linha do tempo (fechada, num link), as artes e o link do card
  const novela = cardDe(p, 'Novela Sinfonia');
  await novela.locator('.prod-atracao').click();
  const painel = p.getByRole('dialog');
  await painel.locator('.pa-arte').first().waitFor();
  assert.equal((await painel.locator('h2').textContent()).trim(), `Novela Sinfonia ${dm(2)} (AH)`);
  // #233: o estado em cima e a praça na linha do cabeçalho
  assert.match(await painel.locator('.cu-sobre').textContent(), /Entrada/);
  assert.equal(await painel.locator('.cu-linha .cu-praca').textContent(), 'G5');
  assert.equal(await painel.getByRole('button', { name: 'Linha do tempo' }).getAttribute('aria-expanded'), 'false', 'a linha do tempo começa fechada');
  await painel.getByRole('button', { name: 'Linha do tempo' }).click();
  const frases = await frasesDoTempo(painel);
  assert.ok(frases.includes('Lia Moraes pegou') && frases.includes('Lia Moraes entregou'), `a linha do tempo diz o que a Lia fez (${frases.join(' · ')})`);
  // o card guarda a seção aberta, por pessoa (#233): fechada de novo, para os passos seguintes
  await painel.getByRole('button', { name: 'Linha do tempo' }).click();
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
  // a sem card: sem o link (#284: o SP, que a quarta fechou, abre de novo)
  await abrirAsPracas(p, ['SP']);
  await quieta(p);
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
  await p.waitForTimeout(200);
  assert.equal(await p.getByRole('dialog').count(), 0, 'o botão e o arrasto não abrem a Produção');
  // abrir o card lê o checklist dele (#255); fora isso, nada é lido do Trello
  assert.ok(semAsLeituras(chamadasAoTrello).every((c) => !c.startsWith('GET')), `nada é lido do Trello além do checklist (${semAsLeituras(chamadasAoTrello).filter((c) => c.startsWith('GET')).join(' | ')})`);
  chamadasAoTrello.splice(0);
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();

  // no celular, a Produção aberta ocupa a tela
  const celular = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await celular.p.locator('.prod-bloco').first().waitFor();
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

/** #146: a arte feita (marcada pela janela do After) conta no card da tela: "1/3 artes" (#284), sem unha. */
async function artesFeitas(navegador, url, db) {
  db.prepare("UPDATE producoes SET artes_marcadas = ? WHERE claquete LIKE 'Show da Noite%'").run(JSON.stringify(['AMANHÃ']));
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  const show = cardDe(p, 'Show da Noite');
  await show.waitFor();
  assert.equal(await artesDoCard(show), '1/3 artes');
  const borda = await show.evaluate((el) => [el, el.querySelector('.prod-artes, .prod-lista-artes')].map((x) => getComputedStyle(x).borderLeftWidth));
  assert.ok(borda.every((w) => parseFloat(w) <= 1), `sem faixa na borda esquerda (${borda.join(', ')})`);
  await capturar(p, '17-producoes-artes-feitas');
  assert.deepEqual(erros, []);
  await ctx.close();
  console.log('ok: a arte feita pela janela do After conta no card ("1/3 artes"), sem unha');
}

/**
 * "Mostrar o código das versões" desligado (#152), de outra pessoa (a escolha é de cada um, guardada pela rota das
 * preferências; o menu do perfil é conferido no e2e da Pauta e no da agenda): a tela de produções mostra só o nome, no
 * computador e no celular, sem etiqueta nenhuma.
 */
async function oCodigoDesligado(navegador, url, api) {
  const RUI = 'rui.costa@exemplo.com';
  const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': RUI, 'content-type': 'application/json' }, body: JSON.stringify({ 'versoes.codigo': false }) });
  assert.equal(r.status, 200);
  await fetch(`${api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': RUI } });
  const pasta = process.env.CAPTURAS_SUFIXO || '';
  for (const [onde, opcoes] of [['computador', { viewport: { width: 1920, height: 1000 } }], ['celular', { ...devices['iPhone 13'] }]]) {
    const { ctx, p, erros } = await abrir(navegador, url, opcoes, '#/designer/producoes', { email: RUI });
    await p.locator('.prod-card').first().waitFor();
    await versoesNosCards(p, `desligado, ${onde}`, false);
    if (pasta) {
      mkdirSync(pasta, { recursive: true });
      await p.screenshot({ path: join(pasta, `producoes-desligada-${onde}.png`), fullPage: onde === 'computador' });
    }
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: "Mostrar o código das versões" desligado: a tela de produções só com o nome, no computador e no celular');
}

/**
 * As versões à mão da claquete sem roteiro no PROMeiro (#154): o apelido é da claquete. "dar as versões" está escondido
 * (#156): a Produção aberta não edita as versões (a claquete sem versão nem mostra a linha delas). As versões guardadas à mão no Show da Noite (pela rota, como
 * antes) continuam no fim do nome, no topo dela e no card, com a origem "à mão" na dica; tiradas, o nome volta sem código.
 */
async function asVersoesAMaoSemRoteiro(navegador, url) {
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  const show = cardDe(p, 'Show da Noite');
  await show.waitFor();
  const nome = async () => (await show.locator('.prod-claquete').textContent()).replace(/\s+/g, ' ').trim();
  assert.equal(await nome(), `Show da Noite ${dm(3)} SP`, 'antes: sem código no nome');
  await show.locator('.prod-atracao').click();
  const aberta = p.locator('.pa');
  await aberta.waitFor();
  const apelido = aberta.locator('.apelido-claquete');
  // #156: sem versão, a Produção aberta não mostra a linha das versões nem as dá; o apelido continua
  assert.equal(await apelido.locator('small', { hasText: 'versões' }).count(), 0, 'a Produção aberta sem a seção das versões');
  assert.equal(await aberta.getByRole('button', { name: /Editar as versões|dar as versões/ }).count(), 0, '"dar as versões" escondido');
  // #233: o apelido se dá pelo clique no título
  await aberta.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
  assert.ok(await aberta.locator('button.cu-titulo').isVisible(), 'o apelido continua na Produção aberta, pelo título');
  // as versões à mão guardadas pela rota, como antes (a Produção do card)
  const producao = await show.getAttribute('data-producao');
  const guardar = (versoes) => p.evaluate(async ([id, v]) => (await fetch('/api/apelidos', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ producao: id, versoes: v }) })).status, [producao, versoes]);
  assert.equal(await guardar('PN'), 200, 'gravou pela Produção, sem roteiro');
  await p.keyboard.press('Escape');
  await p.reload();
  await show.locator('.sufixo-versoes').waitFor();
  assert.equal(await nome(), `Show da Noite ${dm(3)} SP (PN)`, 'o card: o código no fim do nome');
  assert.match(await show.locator('.sufixo-versoes').getAttribute('title'), /feitas à mão/, 'o card: a dica diz à mão');
  await show.locator('.prod-atracao').click();
  await aberta.waitFor();
  await aberta.locator('#prod-aberta-titulo .sufixo-versoes').waitFor();
  assert.equal((await aberta.locator('#prod-aberta-titulo').textContent()).replace(/\s+/g, ' ').trim(), `Show da Noite ${dm(3)} SP (PN)`, 'a Produção aberta: o código no fim do nome');
  assert.equal(await aberta.locator('.cu-cabeca').evaluate((e) => getComputedStyle(e).borderLeftWidth), '0px', 'sem unha');
  await capturar(p, '18-producao-aberta-versoes-a-mao');
  // tiradas: o nome volta sem código
  assert.equal(await guardar(''), 200);
  await p.keyboard.press('Escape');
  await p.reload();
  await show.waitFor();
  assert.equal(await nome(), `Show da Noite ${dm(3)} SP`, 'voltou ao inicial');
  assert.deepEqual(erros, []);
  assert.deepEqual(aoTrello, [], 'nada vai ao Trello');
  await ctx.close();
  console.log('ok: a Produção aberta sem "dar as versões" (#156); as versões à mão da claquete sem roteiro no fim do nome, no topo e no card, com a origem "à mão" (#154)');
}

/**
 * #159: o topo parado entre as telas, para quem tem as três áreas (o seletor aparece) e a aba Filmes: o logo, o seletor e
 * o perfil no mesmo lugar (no máximo 1 px) na fila, nas Produções, nos Filmes e na Pauta, logo depois do clique (no meio
 * da troca) e depois; no computador e no celular (ali, sem os Filmes, que têm a entrada própria das prévias, #80).
 * #168: os caminhos são sempre os mesmos, na mesma ordem, com o da tela atual marcado; os ícones só deslizam enquanto o
 * nome do de antes fecha e o da tela nova abre (no celular, sem o nome, nem isso), e o primeiro fica parado.
 */
async function topoEntreAsTelas(navegador, url) {
  for (const [onde, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 900 } }], ['celular', { ...devices['iPhone 13'] }]]) {
    // com VIDEO=pasta, o vídeo curto da troca de tela no computador (#168): o caminho da tela abrindo e o de antes fechando
    const filme = VIDEO && onde === 'computador' ? { recordVideo: { dir: join(VIDEO, 'topo'), size: { width: COMPUTADOR, height: 900 } } } : {};
    const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': CHEFE }, ...opcoes, ...filme });
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    // a aba Filmes ligada (o servidor do teste não tem a leitura) e a lista das prévias vazia
    await ctx.route((u) => u.pathname === '/api/eu', async (r) => r.fulfill({ json: { ...(await (await r.fetch()).json()), filmes: true } }));
    await ctx.route((u) => u.pathname === '/api/filmes/previas', (r) => r.fulfill({ json: [] }));
    const p = await ctx.newPage();
    const erros = [];
    p.on('pageerror', (e) => erros.push(String(e)));
    await p.goto(`${url}#/designer`);
    // (no celular, os Filmes ficam no computador, #269: só os caminhos que o papel usa)
    await p.locator('.barra-topo .topo-filmes').waitFor({ state: 'attached' });
    await p.locator('.barra-topo .seletor-area').waitFor();
    const naFila = await posicoesDoTopo(p);
    const ordem = await caminhosNaOrdem(p);
    const ir = async (caminho, chegou, tela) => {
      await comecarAMedirOsIcones(p);
      await p.locator(`.barra-topo ${caminho}`).click();
      await p.locator(chegou).first().waitFor();
      await topoParado(p, naFila, `${onde}: ${tela}, logo depois do clique`);
      await p.waitForTimeout(700);
      await topoParado(p, naFila, `${onde}: ${tela}`);
      // #168: os mesmos caminhos, na mesma ordem, com o da tela aberto; os ícones deslizam, sem pular
      assert.deepEqual(await caminhosNaOrdem(p), ordem, `${onde}: ${tela}, os caminhos de sempre`);
      assert.equal(await p.locator(`.barra-topo ${caminho}`).getAttribute('aria-current'), 'page', `${onde}: ${tela}, o caminho atual`);
      await iconesSemPulo(p, onde === 'computador', `${onde}: ${tela}`);
    };
    await ir('.topo-producoes', '.prod-pagina', 'Produções');
    // no celular, a aba Filmes é a entrada das prévias (#80), com o topo próprio dela: fica de fora
    if (onde === 'computador') {
      await ir('.topo-filmes', '.pagina.filmes', 'Filmes');
      await capturar(p, '19-topo-filmes');
    }
    await ir('.topo-pauta', '.pagina.pauta', 'Pauta');
    if (onde === 'computador') await capturar(p, '20-topo-pauta');
    await ir('.topo-producoes', '.prod-pagina', 'Produções de novo');
    await ir('.topo-agenda', '.barra-topo .topo-agenda[aria-current="page"]', 'a fila de novo');
    await semRolagemDeLado(p, `${onde}: o topo`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: o topo parado (no máximo 1 px) na fila, nas Produções, nos Filmes e na Pauta, no meio da troca e depois, no computador e no celular; os caminhos de sempre, com o atual aberto e os ícones deslizando (#168)');
}

/** As praças na ordem da tela. */
/** A ordem das praças na tela (sem os blocos dos filmes e dos VTs, #217, que ficam no fim). */
const ordemNaTela = (p) => p.locator('.prod-bloco:not([data-sem-opcao])').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
/** Arrasta a praça pela faixa do nome com o mouse até o meio do bloco de destino; `antes` olha a tela com ela no ar. */
async function arrastarPraca(p, praca, destino, antes = async () => {}) {
  // (na recolhida, pela sigla: o topo dela tem a seta, que é botão)
  const faixa = p.locator(`.prod-bloco[data-praca="${praca}"]`).locator('.prod-bloco-topo, .prod-recolhido h2').first();
  const caixa = await faixa.boundingBox();
  const de = { x: caixa.x + Math.min(40, caixa.width / 2) - 40, y: caixa.y + Math.min(20, caixa.height / 2) - 20 };
  await p.mouse.move(de.x + 40, de.y + 20);
  await p.mouse.down();
  const para = await p.locator(`.prod-bloco[data-praca="${destino}"]`).boundingBox();
  // (#239: os blocos têm larguras diferentes, pelas colunas finas: o meio da praça no ar passa 20 px do meio do destino)
  const bloco = await p.locator(`.prod-bloco[data-praca="${praca}"]`).boundingBox();
  const meio = para.x + para.width / 2 + (para.x < bloco.x ? -20 : 20);
  await p.mouse.move(meio - bloco.width / 2 + (de.x + 40 - bloco.x), de.y + 20, { steps: 12 });
  await antes();
  await p.mouse.up();
}
/** Arrasta a praça pela alça com o dedo (os toques do Chromium): encosta, anda, segura (perto da borda, a área rola
    sozinha) e solta. `segurar`: ms, ou uma função que espera a condição de soltar (a rolagem sozinha anda por quadro, e
    sob carga o navegador dá menos quadros: um tempo fixo às vezes solta antes de chegar). */
async function arrastarPracaNoDedo(p, praca, dx, dy, segurar = 0) {
  const cdp = await p.context().newCDPSession(p);
  const alca = await p.locator(`.prod-bloco[data-praca="${praca}"] .prod-alca`).boundingBox();
  const x = alca.x + alca.width / 2;
  const y = alca.y + alca.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }] });
    await p.waitForTimeout(16);
  }
  await (typeof segurar === 'function' ? segurar() : p.waitForTimeout(segurar));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/**
 * #159, arrumar as praças arrastando: no mouse, pela faixa do nome, o SP vai para antes da G5, e a vizinha abre o espaço
 * deslizando; a ordem fica guardada (recarregar, outro aparelho) e a outra pessoa não é afetada; Esc cancela. #284: a
 * ordem é a das abertas (as recolhidas ficam na pilha, na ordem das praças); a recolhida arrastada para fora da pilha
 * abre onde fica, e o clique do fim do arrasto não a fecha. No dedo (o tablet e o celular), pela alça. Por fim, a ordem
 * de fábrica de volta.
 */
async function arrumarAsPracas(navegador, url) {
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.prod-bloco').first().waitFor();
  assert.equal(await p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.ordem': [], 'producoes.recolhidos': ['FILMES', 'VTS'] }) })).status), 200);
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  await quieta(p);
  const abertas = (pg) => pg.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  assert.deepEqual(await abertas(p), ['G5', 'SP']);
  // (o arrasto guarda as recolhidas e a ordem, cada uma no seu pedido)
  const guardou = (pg = p) => pg.waitForRequest((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.method() === 'PUT' && /producoes\.ordem/.test(r.postData() ?? ''));
  // o SP (aberto) vai para o começo
  let gravou = guardou();
  await gravarMovimento(p);
  await arrastarPraca(p, 'SP', 'G5', async () => {
    const noAr = await p.locator('.prod-bloco.levantado').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
    assert.deepEqual(noAr, ['SP'], 'a praça no ar, levantada');
    assert.deepEqual(await abertas(p), ['SP', 'G5'], 'as outras abrem o lugar dela na hora');
    const houve = await movimento(p);
    assert.ok(houve.includes('deslize bloco G5') && !houve.includes('deslize bloco SP'), `a vizinha desliza para abrir o espaço (${houve})`);
    await capturar(p, '21-producoes-arrumando');
  });
  assert.deepEqual(JSON.parse((await gravou).postData()), { 'producoes.ordem': ['SP', 'G5', 'FILMES', 'VTS', 'RJ', 'INTER'] });
  assert.equal(await p.locator('.prod-bloco.levantado').count(), 0, 'solta, ela assenta');
  assert.equal(await p.getByRole('dialog').count(), 0, 'o arrasto não abre nada');
  // Esc cancela: a ordem volta
  await arrastarPraca(p, 'SP', 'G5', async () => {
    assert.equal(await p.locator('.prod-bloco.levantado').count(), 1, 'a praça no ar');
    await p.keyboard.press('Escape');
  });
  await p.waitForTimeout(300);
  assert.deepEqual(await abertas(p), ['SP', 'G5'], 'o Esc cancela');
  // #284: a recolhida (os Filmes, na pilha) arrastada para fora da pilha abre onde fica; o clique do fim não a fecha
  gravou = guardou();
  await arrastarPraca(p, 'FILMES', 'G5');
  await gravou;
  await quieta(p);
  const depois = await abertas(p);
  assert.ok(depois.length === 3 && depois.includes('FILMES') && depois[0] !== 'FILMES', `a recolhida arrastada abre onde ficou (${depois})`);
  assert.deepEqual(await recolhidos(p), ['RJ', 'INTER'], 'e saiu da pilha');
  await p.reload();
  await p.locator('.prod-bloco').first().waitFor();
  await quieta(p);
  // (#412: todas as que ela deixou abertas, na ordem dela, com a área rolando para o lado)
  assert.deepEqual(await abertas(p), depois, 'depois de recarregar, a ordem continua');
  const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await outra.p.locator('.prod-bloco').first().waitFor();
  assert.deepEqual(await abertas(outra.p), ['G5', 'FILMES', 'SP'], 'a outra pessoa, na ordem de fábrica (#419: os Filmes com as praças)');
  await outra.ctx.close();
  assert.deepEqual(erros, []);
  await ctx.close();

  // no dedo (o tablet, no mesmo aparelho da pessoa): pela alça, a primeira recolhida com Produção sai da pilha e abre
  const tab = await abrir(navegador, url, { ...devices['iPad Mini'], colorScheme: 'dark' });
  await tab.p.locator('.prod-bloco').first().waitFor();
  await quieta(tab.p);
  // (#412: todas as praças com Produção abrem; a última aberta fica recolhida antes, para sair da pilha pela alça)
  const ultimaAberta = (await abertas(tab.p)).at(-1);
  await tab.p.evaluate(async (x) => {
    const eu = await (await fetch('/api/eu')).json();
    await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [...(eu.preferencias['producoes.recolhidos'] ?? []), x] }) });
  }, ultimaAberta);
  await tab.p.reload();
  await tab.p.locator(`.prod-pilha > .prod-bloco[data-praca="${ultimaAberta}"]`).waitFor();
  await quieta(tab.p);
  await tab.p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = 0));
  const daPilha = await tab.p.locator('.prod-pilha > .prod-bloco:not([data-vazio])').first().getAttribute('data-praca');
  // (a alça à vista: a pilha rola por dentro)
  await tab.p.locator(`.prod-pilha > .prod-bloco[data-praca="${daPilha}"]`).evaluate((b) => b.scrollIntoView({ block: 'nearest' }));
  await quieta(tab.p);
  const g = guardou(tab.p);
  await arrastarPracaNoDedo(tab.p, daPilha, 160, 0);
  const pedido = JSON.parse((await g).postData())['producoes.ordem'];
  await quieta(tab.p);
  assert.ok((await abertas(tab.p)).includes(daPilha) && pedido.includes(daPilha), `no dedo, pela alça, a recolhida abre (${daPilha}: ${await abertas(tab.p)})`);
  await capturar(tab.p, '22-producoes-tablet-arrumada');
  assert.deepEqual(tab.erros, []);
  await tab.ctx.close();
  // no celular, as praças uma embaixo da outra: pela alça, a última aberta sobe para o começo (a página rola sozinha)
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'light' });
  await cel.p.locator('.prod-bloco').first().waitFor();
  await quieta(cel.p);
  const noCel = await abertas(cel.p);
  const ultima = noCel.at(-1);
  await cel.p.locator(`.prod-bloco[data-praca="${ultima}"]`).evaluate((b) => b.scrollIntoView({ block: 'center' }));
  const alcaNoCel = await cel.p.locator(`.prod-bloco[data-praca="${ultima}"] .prod-alca`).boundingBox();
  const gc = guardou(cel.p);
  // segura até a página chegar ao topo (a rolagem sozinha), e um pouco mais para a praça assentar na frente
  await arrastarPracaNoDedo(cel.p, ultima, 0, 30 - alcaNoCel.y, async () => {
    await cel.p.waitForFunction(() => scrollY === 0, null, { timeout: 10_000 });
    await cel.p.waitForTimeout(200);
  });
  await cel.p.waitForTimeout(300);
  assert.equal(JSON.parse((await gc).postData())['producoes.ordem'][0], ultima, 'no celular, pela alça, de baixo para cima');
  assert.equal((await abertas(cel.p))[0], ultima);
  await semRolagemDeLado(cel.p, 'celular arrumando');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  // a ordem de fábrica de volta, pela rota
  const volta = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
  await volta.p.locator('.prod-bloco').first().waitFor();
  assert.equal(await volta.p.evaluate(async () => (await fetch('/api/eu/preferencias', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.ordem': [], 'producoes.recolhidos': [] }) })).status), 200);
  await volta.ctx.close();
  console.log('ok: arrumar as praças arrastando: pela faixa do nome (mouse) e pela alça (dedo), as vizinhas deslizando, o Esc cancela, a recolhida arrastada abre (#284), a ordem guardada por pessoa');
}

/** #159, as divisórias por dia no Entregue: hoje, ontem e o dia curto ("qua 25/11"), do mais novo para o mais velho. */
async function divisoriasPorDia(navegador, url, db) {
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Festa na Praça%'").run(new Date().toISOString());
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Show da Noite%'").run(ha(2));
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Cozinha de Vó%'").run(ha(1));
  for (const [tema, opcoes] of [['claro', { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' }], ['escuro', { ...devices['iPhone 13'], colorScheme: 'dark' }]]) {
    const { ctx, p, erros } = await abrir(navegador, url, opcoes);
    await p.locator('.prod-bloco').first().waitFor();
    const dias = coluna(p, 'SP', 'entregue').locator('.prod-dia');
    assert.deepEqual(await textos(dias.locator('.prod-dia-nome')), ['hoje', 'ontem', prazo(-2)], `${tema}: as divisórias por dia`);
    // (#284: a divisória é um item da lista, e os cards do dia vêm depois dela)
    const porDia = await coluna(p, 'SP', 'entregue').locator('.prod-cards > .vaga-y:not(.saindo)').evaluateAll((vs) =>
      vs.reduce((g, v) => (v.querySelector('.prod-dia') ? [...g, []] : (g.at(-1)?.push(v.querySelector('.prod-claquete-texto').textContent.replace(/\s+/g, ' ').trim().replace(/ \([A-Z]+\)$/, '')), g)), []),
    );
    assert.deepEqual(porDia, [[`Festa na Praça ${dm(3)} SP`], [`Cozinha de Vó ${dm(1)} SP`], [`Show da Noite ${dm(3)} SP`]], `${tema}: os cards de cada dia`);
    // nada de unha nas divisórias
    const borda = await dias.evaluateAll((ds) => ds.map((d) => parseFloat(getComputedStyle(d).borderLeftWidth)));
    assert.ok(borda.every((w) => w <= 1));
    await semRolagemDeLado(p, `${tema}: as divisórias`);
    await capturar(p, `23-producoes-divisorias-${tema}`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: o Entregue com as divisórias por dia (hoje, ontem, o dia curto), no computador e no celular');
}

/** O espaço pega o card e a busca no histórico (#161). */
async function espacoEBusca(navegador, url, db, api, chamadasAoTrello) {
  // o palco: a Novela na Entrada da G5, sem ninguém
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Novela Sinfonia%'").run();
  await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [] }) });
  const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'light' });
  await p.locator('.prod-bloco').first().waitFor();
  await quieta(p);
  chamadasAoTrello.splice(0);
  const novela = cardDe(p, 'Novela Sinfonia');
  // a coerência entre as telas (#171): a lupa no lugar de todas e nenhum check verde de estado
  {
    const lugar = await lugarDaLupa(p);
    assert.ok(lugar.ok, `Produções: a lupa na barra do topo, à esquerda do perfil (${JSON.stringify(lugar)})`);
    assert.deepEqual(await checksVerdes(p), [], 'Produções: nenhum check verde de estado');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'Produções: nenhum check verde de estado · sem letra à mão nem texto torto (#262)');
    assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${'Produções: nenhum check verde de estado'}`);
  }
  const lupa = p.getByRole('searchbox', { name: 'Buscar nas produções' });

  // com o foco no campo da busca, o espaço é do campo: nada muda
  await lupa.focus();
  await novela.locator('.prod-atracao').hover();
  await p.keyboard.press(' ');
  await p.waitForTimeout(300);
  assert.equal(await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).count(), 1, 'no campo de texto, o espaço não pega');
  assert.equal(await p.locator('.desfazer').count(), 0);
  assert.deepEqual(semAsLeituras(chamadasAoTrello), []);
  await lupa.press('Escape');

  // o espaço sobre o card: o "Produzir", com o deslize para a Produzindo e a caixinha de desfazer
  await novela.locator('.prod-atracao').hover();
  await gravarMovimento(p);
  await p.keyboard.press(' ');
  await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  assert.ok((await movimento(p)).some((m) => m.startsWith('deslize card Novela Sinfonia')), 'o card pego pelo espaço desliza para a Produzindo');
  const caixinha = p.locator('.desfazer');
  await caixinha.waitFor();
  assert.match(await caixinha.textContent(), /Produzindo Novela Sinfonia/);
  assert.equal(await designersDe(cardDe(p, 'Novela Sinfonia')), 'Lia Moraes');
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`POST /cards/${card(4)}/idMembers ?value=membroLia`]);
  assert.equal(await p.locator('[role="dialog"]').count(), 0, 'o espaço sobre o card não abre a Produção');
  await capturar(p, '24-producoes-espaco-pegou');
  // de novo, no card que já é dela: nada
  await quieta(p);
  await cardDe(p, 'Novela Sinfonia').locator('.prod-atracao').hover();
  await p.keyboard.press(' ');
  await p.waitForTimeout(400);
  assert.equal(await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).count(), 1);
  assert.deepEqual(semAsLeituras(chamadasAoTrello), [], 'o espaço no card que já é da pessoa não faz nada');
  assert.equal(await p.evaluate(() => scrollY + (document.querySelector('.prod-blocos')?.scrollTop ?? 0)), 0, 'o espaço não rola a página');
  // o Desfazer da caixinha, como no Produzir
  await caixinha.getByRole('button', { name: 'Desfazer' }).click();
  await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Novela Sinfonia' }).waitFor();
  await p.waitForFunction((s) => !document.querySelector(s), INDO);
  assert.deepEqual(semAsLeituras(chamadasAoTrello.splice(0)), [`DELETE /cards/${card(4)}/idMembers/membroLia`]);
  console.log('ok: o espaço sobre o card pega (o deslize, a caixinha, o Desfazer); no card que já é da pessoa e no campo de texto, nada');

  // a busca (#161; #350: na visualização escolhida): o entregue de 5 dias atrás, que os blocos não mostram, sem caixa
  // nem acento, aparece no Kanban, na coluna Entregue da praça dele; as praças e as colunas ficam, só com o que bate
  assert.equal(await cardDe(p, 'Jogo Antigo').count(), 0, 'o Jogo Antigo não está nos blocos');
  const topo = p.locator('.prod-na-busca');
  const t0 = Date.now();
  await p.keyboard.press('/');
  await p.keyboard.type('JOGO antígo');
  await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Jogo Antigo' }).waitFor();
  const tempoDaBusca = Date.now() - t0;
  await p.waitForFunction(() => !document.querySelector('.prod-na-busca.buscando'));
  assert.equal(await p.locator('.prod-blocos').isVisible(), true, '#350: o Kanban fica (a busca não troca a tela por uma lista)');
  assert.equal(await p.locator('.prod-busca').count(), 0, '#350: sem a lista dos achados');
  await p.waitForFunction(() => document.querySelectorAll('.prod-blocos .prod-card').length === 1);
  assert.match(await topo.locator('h2').textContent(), /1 produção com/);
  assert.match(await topo.textContent(), /também as entregues há mais tempo · Esc limpa/);
  assert.equal(await designersDe(cardDe(p, 'Jogo Antigo')), 'Enzo Prado');
  assert.ok(await p.locator('.prod-bloco[data-praca="G5"]:not(.recolhido)').isVisible(), 'a praça com o achado fica aberta');
  await semRolagemDeLado(p, 'a busca');
  await capturar(p, '25-producoes-busca');
  console.log(`ok: #350: o tempo da busca no Kanban (do teclado ao card na tela): ${tempoDaBusca} ms`);
  // pela pessoa, pela atração e pela claquete
  await lupa.fill('dora');
  await cardDe(p, 'Jogo Final').waitFor();
  await lupa.fill('ENZO');
  await p.waitForFunction(() => [...document.querySelectorAll('.prod-blocos .prod-card .prod-claquete')].map((e) => e.textContent.slice(0, 11)).join('|') === 'Jogo Antigo');
  await lupa.fill('festa na praca');
  await cardDe(p, 'Festa na Praça').waitFor();
  await p.waitForFunction(() => [...document.querySelectorAll('.prod-blocos .prod-card .prod-claquete')].every((e) => e.textContent.startsWith('Festa na Praça')));
  // um clique abre a Produção; o Esc fecha, e o foco volta para o card
  await lupa.fill('jogo antigo');
  await p.waitForFunction(() => document.querySelectorAll('.prod-blocos .prod-card').length === 1 && document.querySelector('.prod-blocos .prod-claquete')?.textContent.startsWith('Jogo Antigo'));
  await quieta(p);
  await cardDe(p, 'Jogo Antigo').locator('.prod-claquete').click();
  const dialogo = p.locator('[role="dialog"]');
  await dialogo.waitFor();
  assert.match(await dialogo.textContent(), /Jogo Antigo/);
  await capturar(p, '26-producoes-busca-aberta');
  await p.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'detached' });
  assert.equal(await lupa.inputValue(), 'jogo antigo', 'o Esc da Produção aberta só fecha ela');
  // o Esc fora do campo limpa a busca: a linha do que achou sai, e o Kanban volta inteiro, ainda Kanban
  await p.locator('body').click({ position: { x: 5, y: 300 } });
  await p.keyboard.press('Escape');
  await topo.waitFor({ state: 'detached' });
  assert.equal(await lupa.inputValue(), '');
  assert.ok(await p.locator('.prod-blocos').isVisible(), 'o Esc não troca a visualização');
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await cardDe(p, 'Jogo Antigo').waitFor({ state: 'detached' }); // sem a busca, o entregue antigo sai
  // na Lista: a mesma busca, nas mesmas praças e linhas, só com o que bate; o Esc limpa e a Lista fica
  await p.getByRole('radio', { name: 'Lista' }).click();
  await p.locator('.prod-grupos').waitFor();
  await lupa.fill('jogo antigo');
  await p.locator('.prod-grupos .prod-card', { hasText: 'Jogo Antigo' }).waitFor();
  await p.waitForFunction(() => document.querySelectorAll('.prod-grupos .prod-card').length === 1);
  assert.equal(await p.locator('.prod-blocos').count(), 0, 'na Lista, a Lista');
  assert.match(await topo.locator('h2').textContent(), /1 produção com/);
  // #363: na busca, o rodapé dos entregues sem o "nos últimos dias" (a busca traz as entregues de qualquer tempo)
  assert.equal((await p.locator('.prod-grupos .prod-mais').textContent()).replace(/\s+/g, ' ').trim(), '+ 1 entregue');
  await capturar(p, '25b-producoes-busca-lista');
  await lupa.press('Escape');
  await topo.waitFor({ state: 'detached' });
  assert.ok(await p.locator('.prod-grupos').isVisible(), 'o Esc não troca a Lista');
  // #411: a volta ao Kanban fica guardada no servidor (a preferência da pessoa) antes de fechar; sem esperar, com a
  // máquina carregada, o contexto fechava antes do PUT e o celular, logo abaixo, abria na Lista, sem os blocos
  const guardouOKanban = p.waitForResponse((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.request().method() === 'PUT' && /"kanban"/.test(r.request().postData() ?? ''));
  await p.getByRole('radio', { name: 'Kanban' }).click();
  await p.locator('.prod-blocos').waitFor();
  await guardouOKanban;
  assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
  assert.deepEqual(erros, []);
  await ctx.close();

  // no celular: a busca filtra a visualização e cabe sem rolar para o lado
  const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
  await cel.p.locator('.prod-bloco').first().waitFor();
  const lugarNoCelular = await lugarDaLupa(cel.p);
  assert.ok(lugarNoCelular.ok, `celular: a lupa na barra do topo, à esquerda do avatar (${JSON.stringify(lugarNoCelular)})`);
  await cel.p.locator('.lupa-do-topo .busca.lupa').click();
  await cel.p.keyboard.type('jogo');
  await cardDe(cel.p, 'Jogo Antigo').waitFor();
  await cel.p.waitForFunction(() => !document.querySelector('.prod-na-busca.buscando'));
  const borda = await cel.p.locator('.prod-card').evaluateAll((bs) => bs.map((b) => parseFloat(getComputedStyle(b).borderLeftWidth)));
  assert.ok(borda.every((w) => w <= 1), 'nada de unha nos cards');
  await semRolagemDeLado(cel.p, 'celular: a busca');
  await capturar(cel.p, '27-producoes-busca-celular');
  assert.deepEqual(cel.erros, []);
  await cel.ctx.close();
  console.log('ok: a busca (#350: na visualização escolhida, Kanban e Lista): pela claquete, pela pessoa e pela atração, sem caixa nem acento, com o entregue antigo na coluna Entregue; o clique abre a Produção; o Esc limpa sem trocar a visualização; no celular, cabe');
}

/**
 * O vídeo do movimento (#159), com VIDEO=pasta: a primeira carga (as colunas em cascata), o hover do card, o Produzir (a
 * Produzindo se abre, o card desliza, a contagem pula, a caixinha sobe), o arrasto (a Produzindo se abre com o card no
 * ar), fechar e abrir praça (a quarta fecha a mais antiga, o nome gira), arrumar as praças; e o mesmo com
 * prefers-reduced-motion (só esmaecer). Cada vídeo vai como .webm para a pasta.
 */
async function filmar(navegador, url, db, api) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  // um palco arrumado: a Festa e o Show na Entrada do SP, a Novela na da G5, a ordem de fábrica, nada recolhido
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Novela Sinfonia%'").run();
  for (const [nome, movimento] of [['movimento', 'no-preference'], ['movimento-reduzido', 'reduce']]) {
    const ctx = await navegador.newContext({
      extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
      viewport: { width: COMPUTADOR, height: 860 },
      recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 860 } },
      reducedMotion: movimento,
      colorScheme: 'light',
    });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [] }) });
    const p = await ctx.newPage();
    await p.goto(`${url}#/designer`);
    await p.locator('.barra-topo .topo-producoes').waitFor();
    await p.waitForTimeout(700);
    // a troca de tela (o topo parado) e a primeira carga
    await p.locator('.barra-topo .topo-producoes').click();
    await p.locator('.prod-bloco').first().waitFor();
    await p.waitForTimeout(1100);
    // o hover dos cards
    for (const c of ['Festa na Praça', 'Show da Noite', 'Cozinha de Vó']) {
      await cardDe(p, c).locator('.prod-atracao').hover();
      await p.waitForTimeout(450);
    }
    // o Produzir: a Produzindo se abre, o card desliza, a contagem pula, a caixinha sobe
    await mudarNoCard(p, cardDe(p, 'Festa na Praça'));
    await p.waitForTimeout(1400);
    // desfazer: o card volta deslizando, e a Produzindo se recolhe
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await p.waitForTimeout(1300);
    // o arrasto: a Produzindo se abre com o card no ar; o card cai nela
    const novela = cardDe(p, 'Novela Sinfonia');
    const pega = await novela.locator('.prod-claquete').boundingBox();
    await novela.locator('.prod-claquete').hover();
    await p.mouse.down();
    await p.mouse.move(pega.x + pega.width / 2 + 10, pega.y + pega.height / 2 + 4, { steps: 3 });
    await p.waitForTimeout(450);
    const caixa = await coluna(p, 'G5', 'produzindo').boundingBox();
    await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + 90, { steps: 25 });
    await p.waitForTimeout(500);
    await p.mouse.up();
    await p.waitForTimeout(1300);
    // abrir a quarta praça: a mais antiga fecha, deslizando, e a sigla fica deitada no topo
    await p.locator('.prod-bloco[data-praca="INTER"]').click();
    await p.waitForTimeout(1300);
    await p.getByRole('button', { name: 'Recolher o bloco RJ' }).click();
    await p.waitForTimeout(1100);
    await p.locator('.prod-bloco[data-praca="G5"]').click();
    await p.waitForTimeout(1300);
    // arrumar as praças: o SP vai para o começo, as vizinhas deslizam
    const faixa = await p.locator('.prod-bloco[data-praca="SP"] .prod-bloco-topo').boundingBox();
    await p.mouse.move(faixa.x + 60, faixa.y + 22);
    await p.mouse.down();
    await p.mouse.move(40, faixa.y + 22, { steps: 40 });
    await p.waitForTimeout(400);
    await p.mouse.up();
    await p.waitForTimeout(1200);
    const video = p.video();
    await ctx.close();
    renameSync(await video.path(), join(VIDEO, `producoes-${nome}.webm`));
  }
  console.log(`ok: o vídeo do movimento em ${VIDEO}`);
}

/**
 * #160, o card aberto: a Produção abre no centro (720 px, sobre o véu), crescendo do card clicado, e volta para ele ao
 * fechar. A versão V1 fica no detalhe (não no título), com o lápis do apelido; "dar as versões" escondido. A linha do
 * tempo começa fechada e abre e fecha deslizando. A Lia muda a atração (a busca do cadastro), o prazo e os designers
 * (atribui o Caio e tira de novo): o card da tela muda junto, o Trello recebe a escrita (o due, o membro) e a linha do
 * tempo ganha o evento. As artes no esquema da janela do After: a bolinha laranja numerada; marcar risca a arte (o
 * risco se escreve) e marca o item no checklist do card; apagar recolhe a linha e tira o item; "Desfazer" traz a linha e
 * o item de volta; "+ arte" põe uma no fim. O fogo da Festa (o Roteiro ligado) sobe um nível; a Novela, sem Roteiro,
 * tem o fogo em todas as artes, também na incluída, e o clique sobe o nível (#174). Nada de unha, nada de
 * check verde. Claro e escuro no computador; claro e escuro no celular, a tela toda.
 */
/** O card aberto inteiro na captura: a janela cresce até caber o painel (ele rola por dentro). */
/**
 * #235, os anexos do card aberto: a designer cola uma imagem (Ctrl+V fora dos campos) e solta um PDF na janela (com o
 * "Pode soltar" de sempre); a imagem aparece com a miniatura e o PDF com o ícone, o nome e quem incluiu; o clique abre
 * o arquivo guardado pelo PROMeiro. O Trello que recusa deixa o anexo só no PROMeiro, com a linha "o Trello não recebeu"
 * e o "tentar de novo". Tirar tem a caixinha do desfazer. No celular, o anexo entra pelo botão de escolher arquivo. O
 * editor só vê.
 */
const PDF_DE_MENTIRA = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n');
async function osAnexos({ p, painel, funcao, tela, tema, nome, trelloFalso, capturar }) {
  const secao = painel.locator('.cu-secao[data-secao="anexos"]');
  if (funcao === 'editor') {
    assert.equal(await secao.locator('.cu-soltar').count(), 0, `${nome}: o editor não anexa`);
    assert.equal(await secao.locator('.cu-anexo-tirar').count(), 0, `${nome}: o editor não tira anexo`);
    return;
  }
  if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
  await secao.locator('.cu-dobra:not(.fechada)').waitFor();
  const soltar = secao.locator('.cu-soltar');
  await soltar.waitFor();
  if (tela !== 'computador') {
    // no celular e no tablet (o toque, sem colar nem soltar), o anexo entra pelo botão de escolher arquivo
    // #260: só o ícone; o convite no aria-label
    assert.match(await soltar.getAttribute('aria-label'), /Escolher um arquivo/, `${nome}: no toque, o botão de escolher`);
    assert.equal((await soltar.innerText()).trim(), '', `${nome}: a zona de soltar sem texto`);
    await soltar.scrollIntoViewIfNeeded();
    const [escolha] = await Promise.all([p.waitForEvent('filechooser'), soltar.tap()]);
    await escolha.setFiles({ name: `roteiro-${tela}-${tema}.pdf`, mimeType: 'application/pdf', buffer: PDF_DE_MENTIRA });
    // #411: o guardado, não o "guardando…" (a vaga dele fecha aos poucos, #261, e os dois ficam juntos um instante)
    await secao.locator(ANEXO_GUARDADO, { hasText: `roteiro-${tela}-${tema}.pdf` }).waitFor();
    await capturar('anexos');
    return;
  }
  if (tema === 'dark') {
    await secao.locator('.cu-anexo').first().waitFor();
    await capturar('anexos');
    return;
  }
  assert.match(await soltar.getAttribute('aria-label'), /Cole uma imagem/, `${nome}: o convite de colar`);
  assert.equal((await soltar.innerText()).trim(), '', `${nome}: a zona de soltar sem texto`);
  if (tema === 'light') await oRoteiroUmaVez({ p, painel, secao, nome, capturar });
  // colar uma imagem (Ctrl+V fora dos campos): a área de transferência chama todas de image.png
  await p.evaluate(async () => {
    const tela = document.createElement('canvas');
    tela.width = 320;
    tela.height = 172;
    const c = tela.getContext('2d');
    const g = c.createLinearGradient(0, 0, 320, 172);
    g.addColorStop(0, '#3a35e0');
    g.addColorStop(0.6, '#b0175a');
    g.addColorStop(1, '#e2532b');
    c.fillStyle = g;
    c.fillRect(0, 0, 320, 172);
    c.fillStyle = '#ffcf6b';
    c.beginPath();
    c.arc(270, 48, 26, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.font = 'bold 30px monospace';
    c.fillText('FESTA!', 28, 104);
    const blob = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'image.png', { type: 'image/png' }));
    document.activeElement?.blur?.();
    document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  const imagem = secao.locator(ANEXO_GUARDADO, { has: p.locator('.cu-anexo-miniatura.imagem') }).first();
  await imagem.waitFor();
  assert.match(await imagem.locator('.cu-anexo-legenda b').textContent(), /^colada-\d\d-\d\d-\d\dh\d\d\.png$/, `${nome}: a colada com o dia e a hora`);
  assert.match(await imagem.locator('.cu-anexo-legenda').textContent(), /Lia Moraes/, `${nome}: quem incluiu`);
  await imagem.locator('img').evaluate((i) => (i.complete ? null : new Promise((ok) => i.addEventListener('load', ok, { once: true }))));
  assert.ok(await imagem.locator('img').evaluate((i) => i.naturalWidth > 0), `${nome}: a miniatura da imagem guardada`);
  // soltar um PDF na janela, com o Trello recusando: o "Pode soltar" e depois a linha da falha com o "tentar de novo"
  trelloFalso.recusar = true;
  const transferencia = await p.evaluateHandle((bytes) => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array(bytes)], 'regulamento.pdf', { type: 'application/pdf' }));
    return dt;
  }, [...PDF_DE_MENTIRA]);
  await soltar.dispatchEvent('dragenter', { dataTransfer: transferencia });
  await soltar.dispatchEvent('dragover', { dataTransfer: transferencia });
  await p.locator('.soltar .soltar-titulo', { hasText: 'Pode soltar' }).waitFor();
  await capturar('anexos-soltando');
  await soltar.dispatchEvent('drop', { dataTransfer: transferencia });
  await p.locator('.soltar').waitFor({ state: 'detached' });
  const pdf = secao.locator(ANEXO_GUARDADO, { hasText: 'regulamento.pdf' });
  await pdf.locator('.cu-anexo-miniatura.pdf').waitFor();
  const falha = secao.locator('.cu-anexo-falha', { hasText: 'regulamento.pdf' });
  await falha.waitFor();
  assert.match(await falha.textContent(), /o Trello não recebeu regulamento\.pdf; ficou só no PROMeiro/);
  await capturar('anexos-trello-falhou');
  trelloFalso.recusar = false;
  await falha.getByRole('button', { name: 'tentar de novo' }).click();
  await falha.waitFor({ state: 'detached' });
  // o clique abre o arquivo guardado pelo PROMeiro
  const href = await pdf.locator('a').getAttribute('href');
  assert.match(href, /^\/api\/anexos\/[0-9a-f-]{36}\/regulamento\.pdf$/);
  const aberto = await p.evaluate(async (h) => { const r = await fetch(h); return { status: r.status, tipo: r.headers.get('content-type') }; }, href);
  assert.deepEqual(aberto, { status: 200, tipo: 'application/pdf' }, `${nome}: o PDF abre`);
  await capturar('anexos');
  // tirar, com a caixinha do desfazer; o desfazer devolve
  await pdf.hover();
  await pdf.getByRole('button', { name: 'Tirar o anexo regulamento.pdf' }).click();
  await p.locator('.desfazer', { hasText: 'Tirou o anexo' }).waitFor();
  await pdf.waitFor({ state: 'detached' });
  await capturar('anexo-tirado');
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await secao.locator(ANEXO_GUARDADO, { hasText: 'regulamento.pdf' }).waitFor();
  // o tipo de fora é recusado com a mensagem clara, antes de subir
  await soltar.dispatchEvent('drop', { dataTransfer: await p.evaluateHandle(() => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'video.mp4', { type: 'video/mp4' })); return dt; }) });
  await painel.getByText(/video\.mp4 não é um tipo aceito/).waitFor();
}

/**
 * #253, a Descrição do card, só no PROMeiro: vazia, só o "+ descrição"; a designer escreve com os atalhos do markdown
 * (a lista, o link, o negrito), salva sozinha (guardada em markdown), e a caixinha desfaz o texto inteiro de uma vez. A
 * seção fica recolhida de início, com a primeira linha. O editor também escreve. Nada vai ao Trello.
 */
async function aDescricao({ p, painel, funcao, nome, db, festaId, chamadasAoTrello, capturar }) {
  const guardada = () => db.prepare('SELECT descricao FROM producoes WHERE id = ?').get(festaId).descricao;
  const esperarGuardada = async (esperado) => {
    for (let i = 0; i < 60 && guardada() !== esperado; i++) await p.waitForTimeout(100);
    assert.equal(guardada(), esperado, `${nome}: a descrição guardada em markdown`);
  };
  const trelloAntes = chamadasAoTrello.length;
  const campo = painel.locator('.cu-descricao-texto[contenteditable="true"]');
  if (funcao === 'designer') {
    assert.equal(await painel.locator('[data-secao="descricao"]').count(), 0, `${nome}: vazia, sem o bloco`);
    const mais = painel.getByRole('button', { name: '+ descrição' });
    await mais.scrollIntoViewIfNeeded();
    await capturar('descricao-vazia');
    await mais.click();
    await campo.waitFor();
    // o "+ descrição" abre já no campo
    await p.waitForFunction(() => document.activeElement?.classList.contains('cu-descricao-texto'));
    await p.keyboard.type('Atenção ao **logo novo** ');
    await p.keyboard.press('Enter');
    await p.keyboard.type('- usar a versão clara');
    await p.keyboard.press('Enter');
    await p.keyboard.type('ver o [guia](https://exemplo.com/guia) ');
    const md = 'Atenção ao **logo novo**\n\n- usar a versão clara\n- ver o [guia](https://exemplo.com/guia)';
    await esperarGuardada(md);
    assert.equal(await campo.locator('ul li').count(), 2, `${nome}: a lista`);
    assert.equal(await campo.locator('a[href="https://exemplo.com/guia"]').count(), 1, `${nome}: o link`);
    await p.locator('.desfazer', { hasText: 'Descrição salva' }).waitFor();
    await capturar('descricao-escrita');
    // o desfazer volta o texto inteiro de uma vez: a Descrição vazia de novo
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await esperarGuardada('');
    await campo.locator('ul').waitFor({ state: 'detached' });
    // de novo, e fica: #408, o bloco em destaque, que não recolhe; o "editar" leva ao campo
    await p.locator('.cu-descricao-destaque .cu-descricao-editar').click();
    await p.waitForFunction(() => document.activeElement?.classList.contains('cu-descricao-texto'));
    await p.keyboard.type('Atenção ao **logo novo** ');
    await p.keyboard.press('Enter');
    await p.keyboard.type('- usar a versão clara');
    await esperarGuardada('Atenção ao **logo novo**\n\n- usar a versão clara');
    assert.equal(await painel.locator('.cu-descricao-destaque .cu-rotulo button, .cu-descricao-destaque [aria-expanded]').count(), 0, `${nome}: a Descrição em destaque não recolhe`);
    // #441: a linha do tempo no pé; aberta, a caixa com as ações
    await abrirOTempo(painel);
    await painel.locator('.cu-tempo-caixa .lt-item', { hasText: 'editou a descrição' }).first().waitFor({ state: 'attached' });
    await painel.getByRole('button', { name: 'Linha do tempo' }).click();
    await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
  } else {
    // o editor também escreve: o bloco em destaque, no topo, com o texto, e ele acrescenta
    const secao = painel.locator('.cu-descricao-destaque');
    await secao.waitFor();
    await secao.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    await campo.locator('li').last().click();
    await p.waitForFunction(() => document.activeElement?.classList.contains('cu-descricao-texto'));
    // o ProseMirror lê a seleção do clique no selectionchange, logo depois: a tecla no mesmo instante (só o robô é tão
    // rápido) ainda acharia o cursor no começo
    await p.waitForTimeout(150);
    await p.keyboard.press('End');
    await p.keyboard.press('Enter');
    await p.keyboard.type('corte no fim');
    await esperarGuardada('Atenção ao **logo novo**\n\n- usar a versão clara\n- corte no fim');
    await capturar('descricao-do-editor');
  }
  assert.deepEqual(semAsLeituras(chamadasAoTrello.slice(trelloAntes)), [], `${nome}: a descrição não vai ao Trello`);
}

/** #253: a Descrição é a primeira da coluna do card (no celular, logo depois do texto do roteiro), logo abaixo do título.
    #408 (o #409): no bloco próprio, em destaque (o fundo levemente tingido, o rótulo, o "editar" e o texto maior), sem
    faixa na borda, sem passar da coluna (nada vaza) e sem texto explicativo à vista. Com a Descrição escrita (a designer
    escreve no computador claro, antes). */
async function aDescricaoNaColuna({ p, painel, nome, tela, capturar }) {
  const secao = painel.locator('.cu-descricao-destaque');
  if (!(await secao.count())) return;
  await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  // a primeira da coluna do card
  // #441: a primeira da coluna das seções (no celular, logo depois do texto do roteiro)
  assert.ok(await painel.locator(':is(.cu-lado-rola, .cu-rola)').evaluate((c) => [...c.children].find((e) => e.dataset.secao !== 'texto')?.classList.contains('cu-descricao-destaque')), `${nome}: a Descrição no topo da coluna do card`);
  const medidas = await secao.evaluate((e) => {
    const c = getComputedStyle(e);
    const papel = getComputedStyle(e.closest('.card-aberto')).backgroundColor;
    const texto = e.querySelector('.cu-descricao-texto');
    const coluna = e.closest('.cu-lado-rola, .cu-rola').getBoundingClientRect();
    const b = e.getBoundingClientRect();
    return { fundo: c.backgroundColor, papel, borda: parseFloat(c.borderLeftWidth), sombra: c.boxShadow, fonte: getComputedStyle(texto).fontSize, dentro: b.left >= coluna.left - 0.5 && b.right <= coluna.right + 0.5, rotulo: e.querySelector('h3')?.textContent };
  });
  assert.notEqual(medidas.fundo, medidas.papel, `${nome}: o fundo levemente tingido (${JSON.stringify(medidas)})`);
  assert.ok(medidas.borda <= 1 && !/inset/.test(medidas.sombra), `${nome}: sem faixa na borda`);
  assert.equal(medidas.fonte, '16.5px', `${nome}: o texto maior`);
  assert.ok(medidas.dentro, `${nome}: o bloco não passa da coluna`);
  assert.equal(medidas.rotulo, 'Descrição');
  assert.equal((await secao.locator('.cu-descricao').innerText()).includes('Salva sozinha'), false, `${nome}: sem texto explicativo`);
  assert.ok((await secao.locator('.cu-descricao ul li').count()) >= 1, `${nome}: a lista, com o marcador`);
  assert.equal(await secao.locator('.cu-descricao ul').evaluate((e) => getComputedStyle(e).listStyleType), 'disc', `${nome}: o marcador da lista`);
  if (tela !== 'tablet') {
    await secao.scrollIntoViewIfNeeded();
    // o ponteiro fora do card, para a captura não pegar o hover
    if (tela === 'computador') await p.mouse.move(2, 2);
    if (capturar) await capturar('descricao');
  }
}

/** #349: o roteiro aparece uma vez só no card: não entra nos Anexos (nem na conta). #408 (a C do #409): o texto do roteiro
    fica no card (à esquerda; no celular, a seção que recolhe), e o "Roteiro · Ver" sai: o "abrir a revisão" no pé do texto
    abre a tela do roteiro, e o voltar traz o card de volta. */
async function oRoteiroUmaVez({ p, painel, secao, nome, capturar }) {
  assert.equal(await secao.locator('.cu-anexo.roteiro, .cu-anexo-miniatura.roteiro').count(), 0, `${nome}: o roteiro não está nos anexos`);
  assert.doesNotMatch((await secao.locator('.cu-rotulo').innerText()).trim(), /roteiro/i, `${nome}: nada de "roteiro" ao lado de Anexos`);
  assert.equal(await painel.locator('.cu-secao[data-secao="roteiro"]').count(), 0, `${nome}: sem o "Roteiro · Ver" da ficha`);
  // "roteiro" uma vez só nas colunas do card (o título do texto), fora os nomes dos arquivos anexados
  const vezes = await painel.locator('.cu-corpo-do-card').evaluate((c) => {
    const copia = c.cloneNode(true);
    copia.querySelectorAll('.cu-anexo').forEach((a) => a.remove());
    document.body.append(copia);
    const t = copia.innerText;
    copia.remove();
    return (t.match(/roteiro/gi) ?? []).length;
  });
  assert.equal(vezes, 1, `${nome}: "roteiro" uma vez só no card (${vezes})`);
  // no celular, a seção do texto começa recolhida, com o resumo; aberta, o texto e o pé
  const doTexto = painel.locator('.cu-secao[data-secao="texto"]');
  if (await doTexto.count()) {
    if (await doTexto.evaluate((e) => e.classList.contains('fechada'))) {
      assert.match((await doTexto.locator('.cu-resumo').innerText()).trim(), /^\d+ artes? · v\d+/, `${nome}: o resumo do texto recolhido`);
      await doTexto.locator('.cu-rotulo button').click();
    }
    await doTexto.locator('.cu-dobra:not(.fechada)').waitFor();
  }
  const abrir = painel.locator('.cu-texto-pe .cu-texto-revisao');
  assert.equal((await abrir.innerText()).trim(), 'abrir a revisão', `${nome}: o "abrir a revisão"`);
  assert.match((await painel.locator('.cu-texto-pe .cu-texto-redator').innerText()).replace(/\s+/g, ' ').trim(), /Redator.*Rita/i, `${nome}: o redator no pé do texto`);
  await capturar('roteiro-no-texto');
  const tituloAntes = (await painel.locator('.cu-titulo-linha').first().innerText()).trim();
  await abrir.click();
  await p.locator('article.folha .texto').waitFor({ timeout: 15000 });
  const voltar = p.locator('.topo .aberto-voltar');
  await voltar.waitFor();
  assert.equal((await voltar.innerText()).trim(), 'Produções', `${nome}: o voltar diz o destino`);
  await capturar('roteiro-aberto-pelo-ver');
  // o voltar traz as Produções com o card aberto de novo
  await voltar.click();
  // #417: no celular, a seção do texto volta recolhida, com o pé também na linha dela (dois no DOM): basta um
  await painel.locator('.cu-texto-pe .cu-texto-revisao').first().waitFor({ state: 'attached', timeout: 15000 });
  await capturar('de-volta-ao-card');
  // o card reaberto é o mesmo de antes: o título com o código das versões ("(A)")
  assert.equal((await painel.locator('.cu-titulo-linha').first().innerText()).trim(), tituloAntes, `${nome}: o título do card reaberto igual ao de antes`);
}

/** O texto do Roteiro da Festa: a locução e a arte "AMANHÃ" (é dela que sai o código "A" das versões). */
const PARAGRAFO = (texto, arte) => ({ type: 'paragraph', content: [{ type: 'text', text: texto, ...(arte ? { marks: [{ type: 'arte', attrs: { id: arte } }] } : {}) }] });
const DOC_DA_FESTA = { type: 'doc', content: [PARAGRAFO('LOC: a festa fictícia na praça.'), PARAGRAFO('AMANHÃ', 'a0')] };

async function capturarOCard(p, nome) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  const { width } = p.viewportSize();
  const alto = await p.evaluate(() => {
    const r = document.querySelector('.card-aberto-rolar');
    return r ? r.scrollHeight + (innerWidth > 600 ? 140 : 0) : innerHeight;
  });
  const antes = p.viewportSize().height;
  await p.setViewportSize({ width, height: Math.max(antes, Math.ceil(alto)) });
  await p.waitForTimeout(450);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
  await p.setViewportSize({ width, height: antes });
}

/**
 * #366: a Lia sem a escala da arte (o padrão sem turno): a diária da Festa é "sem escala", com o nome dela no title, só
 * para a arte; o editor não vê as diárias. Nas duas visões, no computador e no celular, no claro e no escuro, com as
 * capturas. A escala volta no fim. Os designers da peça são os de agora e os que já entraram e saíram (#225): na
 * sequência toda, o card aberto (#160) atribui o Caio à Festa e tira de novo; #394: como ele ficou menos de 1 hora (pegou
 * e saiu), não entra no title.
 */
async function semEscalaNoCard(navegador, url, api, db, festaId) {
  // (#225: o Caio conta se já entrou na Festa, mesmo tendo saído; #394: mas não quando ficou menos de 1 hora, pegou e
  // saiu, como o card aberto faz na sequência toda)
  const idas = db.prepare("SELECT tipo, quando FROM eventos WHERE producao_id = ? AND ((tipo = 'designer-entrou' AND depois = 'Caio Prates') OR (tipo = 'designer-saiu' AND antes = 'Caio Prates')) ORDER BY quando").all(festaId);
  let caioFicou = 0;
  for (let i = 0; i < idas.length; i++) if (idas[i].tipo === 'designer-entrou') caioFicou += Date.parse(idas[i + 1]?.tipo === 'designer-saiu' ? idas[i + 1].quando : new Date().toISOString()) - Date.parse(idas[i].quando);
  const caioConta = idas.length > 0 && caioFicou >= 3_600_000;
  const titulo = `Sem escala: ${caioConta ? 'Lia Moraes e Caio Prates' : 'Lia Moraes'}`;
  const padrao = (corpo) => fetch(`${api}/escala-da-arte/padrao`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ email: LIA, ...corpo }) });
  assert.equal((await padrao({ turno: null, dias: [] })).status, 200, 'a Lia sem escala');
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of [['computador', { viewport: { width: 1440, height: 900 } }], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        await p.locator('.prod-bloco').first().waitFor();
        const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
        if (await sp.count()) {
          await (tela === 'celular' ? sp.tap() : sp.click());
          await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
        }
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await (tela === 'celular' ? festa.tap() : festa.click());
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        await painel.locator('.cu-linha .cu-praca').waitFor();
        if (funcao === 'designer') {
          const diaria = painel.locator('.cu-linha .cu-diarias');
          await diaria.waitFor();
          assert.equal(await diaria.textContent(), 'sem escala', `${nome}: "sem escala", e não 0`);
          assert.equal(await diaria.getAttribute('title'), titulo, `${nome}: quem está sem escala no title`);
        } else assert.equal(await painel.locator('.cu-diarias').count(), 0, `${nome}: o editor não vê as diárias`);
        await semRolagemDeLado(p, `${nome}: o card sem escala`);
        await capturarOCard(p, `366-sem-escala-${nome}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  assert.equal((await padrao({ turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] })).status, 200, 'a escala da Lia de volta');
  console.log('ok (#366): sem a escala da arte, a diária é "sem escala", com quem está sem escala no title; o editor não vê');
}

/**
 * #383: o papel da Lia (o Produtor do design) sem ponto: a escala dela só com os dias (todos), e a Festa, que ela pegou
 * há dois dias, conta 1 diária inteira por dia trabalhado, sem fração de hora; #394: a ponta (anteontem, ou hoje) só
 * conta com meio dia ou mais: ontem e uma das pontas, "2 diárias até agora" (às 12h em ponto, as duas). O editor não vê as diárias. Nas duas visões, no computador e no celular, no claro e no escuro, com as capturas.
 * A marca e a escala voltam no fim.
 */
async function semPontoNoCard(navegador, url, api) {
  const comoChefe = (caminho, corpo, method = 'POST') => fetch(`${api}${caminho}`, { method, headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const ponto = (liga) => comoChefe('/configuracao/papeis', { acao: 'ponto', papel: 'produtor', liga });
  const desligou = await ponto(false);
  assert.equal(desligou.status, 200, await desligou.clone().text());
  assert.equal((await desligou.json()).papel.batePonto, false, 'o Produtor do design sem ponto');
  const padrao = await comoChefe('/escala-da-arte/padrao', { email: LIA, turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] }, 'PUT');
  assert.equal((await padrao.json()).padrao.turno, null, 'sem ponto, o padrão guarda só os dias');
  // #394: o pegou foi há 48 horas: a ponta de anteontem tem 24h menos a hora de agora; a de hoje, a hora de agora
  const [hh, mm] = new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Sao_Paulo', hour12: false }).split(':').map(Number);
  const agoraEmHoras = hh + mm / 60;
  const esperadas = 1 + (24 - agoraEmHoras >= 12 ? 1 : 0) + (agoraEmHoras >= 12 ? 1 : 0);
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of [['computador', { viewport: { width: 1440, height: 900 } }], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        await p.locator('.prod-bloco').first().waitFor();
        const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
        if (await sp.count()) {
          await (tela === 'celular' ? sp.tap() : sp.click());
          await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
        }
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await (tela === 'celular' ? festa.tap() : festa.click());
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        await painel.locator('.cu-linha .cu-praca').waitFor();
        if (funcao === 'designer') {
          const diaria = painel.locator('.cu-linha .cu-diarias');
          await diaria.waitFor();
          assert.equal(await diaria.textContent(), `${esperadas} diárias até agora`, `${nome}: um dia inteiro por dia trabalhado; a ponta, com meio dia ou mais`);
        } else assert.equal(await painel.locator('.cu-diarias').count(), 0, `${nome}: o editor não vê as diárias`);
        await semRolagemDeLado(p, `${nome}: o card sem ponto`);
        await capturarOCard(p, `383-sem-ponto-${nome}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  assert.equal((await ponto(true)).status, 200, 'o ponto do Produtor do design de volta');
  assert.equal((await comoChefe('/escala-da-arte/padrao', { email: LIA, turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] }, 'PUT')).status, 200, 'a escala da Lia de volta');
  console.log(`ok (#383, #394): o papel sem ponto conta 1 diária inteira por dia trabalhado no card, a ponta com meio dia ou mais ("${esperadas} diárias até agora"); o editor não vê`);
}

/**
 * #233, o card aberto universal nas Produções, nos dois papéis. A designer (a Lia, Produtora do design) vê as Artes, as
 * Alterações e os Anexos na coluna larga, a ficha e o resto ao lado; o fogo; os três caminhos (as bases, a saída da arte
 * em destaque e o projeto), sem a troca Windows / Mac, pela atração do cadastro, e sem atração o pedaço que falta
 * tracejado, com "Ligar a atração" (ligada, os caminhos entram); o redator no Roteiro com a bolinha e o balão; o "Ver o
 * roteiro" à vista mesmo com a seção fechada; o card guarda, por pessoa, a seção fechada; o ícone do Trello. O editor
 * (o Edu, papel Editor) vê a Edição e editor, os Caminhos e o Roteiro na larga; sem o fogo, sem o projeto, sem o Trello,
 * sem o Entregar; a atração, as campanhas e os designers só para ler. No computador, no tablet e no celular, no claro
 * e no escuro, com as capturas.
 */
async function oCardUniversal(navegador, url, db, api, trelloFalso, chamadasAoTrello = []) {
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  db.prepare("UPDATE producoes SET atracao = NULL, designers = '[]' WHERE claquete LIKE 'Festa na Praça%'").run();
  // as diárias (#225): a Lia na escala da arte (de manhã, todo dia) e pegou a Festa há dois dias
  const escala = await fetch(`${api}/escala-da-arte/padrao`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ email: LIA, turno: 'manha', dias: [0, 1, 2, 3, 4, 5, 6] }) });
  assert.equal(escala.status, 200, 'a escala da arte da Lia');
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  const haDois = new Date(Date.now() - 2 * 86_400_000).toISOString();
  db.prepare("INSERT INTO eventos (id, producao_id, tipo, depois, quem_nome, quando, anotado_em) VALUES ('ev-e2e-diarias', ?, 'designer-entrou', 'Lia Moraes', 'Lia Moraes', ?, ?) ON CONFLICT (id) DO NOTHING").run(festaId, haDois, haDois);
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['tablet', devices['iPad Mini']],
    ['celular', devices['iPhone 13']],
  ];
  const unhas = (painel) => painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  let n = 80;
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        const tocar = (l) => (celular || tela === 'tablet' ? l.tap() : l.click());
        const abrirAFesta = async () => {
          await p.locator('.prod-bloco').first().waitFor();
          // a praça SP recolhida (o que não cabe) abre antes
          const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
          if (await sp.count()) {
            await tocar(sp);
            await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
          }
          const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
          await festa.scrollIntoViewIfNeeded();
          await tocar(festa);
        };
        await abrirAFesta();
        const painel = p.getByRole('dialog');
        const card = painel.locator('.cu');
        await card.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        // as medidas do cabeçalho (o Status, o balão da conversa) só depois de o card terminar de crescer: no meio da
        // abertura (a escala de 0,98), o Status ficava uns pixels acima da área que rola
        await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));
        // (para o editor, as Artes ficam fechadas ao lado: estão na página, recolhidas)
        await painel.locator('.cu-secao[data-secao="artes"] .pa-arte').first().waitFor({ state: 'attached' });
        assert.equal(await card.getAttribute('data-funcao'), funcao, `${nome}: a função de quem olha`);
        // a ordem: as da função primeiro (#441: uma lista só, a `ORDEM` da função, na coluna das seções)
        const primeiras = await painel.locator(':is(.cu-lado-rola, .cu-rola) > .cu-secao:not([data-secao="texto"])').evaluateAll((l) => l.map((e) => e.dataset.secao));
        // a Descrição (#253), quando tem texto, vem antes de todas; vazia, é só o "+ descrição" no mesmo lugar
        // #260: os Caminhos na larga também para a designer; a Edição e editor só com a claquete na Pauta
        // #408 (a C do #409): com o texto do roteiro, o "Roteiro · Ver" sai (o redator e o "abrir a revisão" ficam no pé do texto)
        await painel.locator('.cu-texto-caixa .texto').waitFor({ state: 'attached' });
        const comTexto = await card.evaluate((e) => e.classList.contains('com-texto'));
        assert.ok(comTexto, `${nome}: a Festa tem o texto do roteiro no card`);
        assert.deepEqual(primeiras.filter((x) => x !== 'descricao' && x !== 'edicao'), funcao === 'designer' ? ['artes', 'alteracoes', 'caminhos', 'anexos'] : ['caminhos', 'artes', 'alteracoes', 'anexos'], `${nome}: a coluna do card`);
        // #441: a ficha (Campanhas, Designers, PRAZO) na cabeça, por cima do corpo
        const [ficha, corpo] = await Promise.all(['.cu-cab-ficha', '.cu-corpo-do-card'].map((c) => painel.locator(c).boundingBox()));
        assert.ok(ficha.y + ficha.height <= corpo.y + 1, `${nome}: a ficha na cabeça (${JSON.stringify([ficha, corpo])})`);
        if (tela !== 'celular') {
          // #441: o texto à esquerda e as seções à direita, cada um rolando por dentro; o fim do texto e o corte da coluna
          // das seções na mesma altura
          const [texto, caixa, lado] = await Promise.all(['.cu-texto-col', '.cu-texto-col > .cu-texto-caixa', '.cu-lado-rola'].map((c) => painel.locator(c).boundingBox()));
          assert.ok(texto.x + texto.width <= lado.x + 1, `${nome}: o texto à esquerda das seções (${JSON.stringify([texto, lado])})`);
          assert.ok(Math.abs(caixa.y + caixa.height - (lado.y + lado.height)) <= 1, `${nome}: o fim do texto no corte das seções (${JSON.stringify([caixa, lado])})`);
        } else assert.equal(await painel.locator('.cu-rola').count(), 1, `${nome}: uma rolagem só`);
        // o cabeçalho: o estado com a bolinha, a claquete no título (o clique edita o apelido), a praça e "vai ao ar"
        assert.match(await painel.locator('.cu-sobre').textContent(), /Entrada|Produzindo|Entregue/);
        assert.match(await painel.locator('#prod-aberta-titulo').textContent(), /Festa na Praça/);
        assert.equal(await painel.locator('.cu-linha .cu-praca').textContent(), 'SP');
        assert.equal(await painel.locator('.cda-sistema').count(), 0, `${nome}: sem a troca Windows / Mac`);
        // #349: a linha do tempo vem recolhida; o balão da conversa inteiro, dentro da área que rola; o Status (as
        // etiquetas da arte) é a mesma peça do balão da conversa, no mesmo tamanho e fundo
        assert.equal(await painel.getByRole('button', { name: 'Linha do tempo' }).getAttribute('aria-expanded'), 'false', `${nome}: a linha do tempo recolhida`);
        const [conversa, area] = await Promise.all([painel.locator('.cu-conversa').boundingBox(), p.locator('.card-aberto-rolar').boundingBox()]);
        assert.ok(conversa.y >= area.y + 2, `${nome}: o balão da conversa inteiro (${JSON.stringify([conversa, area])})`);
        const botaoDoStatus = painel.getByRole('button', { name: 'Status' });
        assert.equal(await botaoDoStatus.count(), funcao === 'designer' ? 1 : 0, `${nome}: o Status para quem atribui arte`);
        if (funcao === 'designer') {
          const [st, cv] = await Promise.all([botaoDoStatus, painel.locator('.cu-conversa')].map((l) => l.evaluate((e) => { const r = e.getBoundingClientRect(); const c = getComputedStyle(e); const i = e.querySelector('svg').getBoundingClientRect(); return { h: Math.round(r.height), fundo: c.backgroundColor, icone: Math.round(i.width), centro: Math.abs(r.top + r.height / 2 - (i.top + i.height / 2)) <= 1 }; })));
          assert.deepEqual(st, cv, `${nome}: o Status no mesmo peso e tamanho do balão da conversa`);
          assert.ok(await botaoDoStatus.boundingBox().then((b) => b.y >= area.y + 2), `${nome}: o Status inteiro`);
        }
        // as diárias da peça (#225), discretas, só para a arte (e a coordenação); a peça em andamento, "até agora"
        if (funcao === 'designer') assert.match(await painel.locator('.cu-linha .cu-diarias').textContent(), /^\d+(,\d+)? diárias? até agora$/);
        else assert.equal(await painel.locator('.cu-diarias').count(), 0, `${nome}: o editor não vê as diárias`);
        // o tempo e o selo do roteiro, à vista (o editor fecha a chamada no tempo). #441: na linha da versão do texto (no
        // celular, recolhido, ao lado de "Texto do roteiro")
        assert.equal(await painel.locator(tela === 'celular' ? '.cu-secao[data-secao="texto"] > .cu-rotulo .cu-tempo-da-chamada' : '.cu-texto-sobre .cu-tempo-da-chamada').textContent(), "até 30''");
        assert.equal(await painel.locator(tela === 'celular' ? '.cu-secao[data-secao="texto"] > .cu-rotulo .cu-selo' : '.cu-texto-sobre .cu-selo').textContent(), 'A12');
        // sem atração (a Novela, uma vez, pela designer): o pedaço que falta tracejado, depois da raiz das atrações, e o
        // convite; ligada a atração, os caminhos entram animados
        if (funcao === 'designer' && tela === 'computador' && tema === 'light') {
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          const novela = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete');
          await novela.scrollIntoViewIfNeeded();
          await tocar(novela);
          // #294: sem atração e sem caminho digitado, os campos dos caminhos aparecem vazios: nada montado pela metade,
          // sem as lacunas, sem caminho de exemplo e sem frase; o copiar travado
          const secaoDosCaminhos = painel.locator('.cu-secao[data-secao="caminhos"]');
          await secaoDosCaminhos.locator('.cdc-caminho[data-vazio]').first().waitFor();
          assert.deepEqual(await secaoDosCaminhos.locator('.cdc-caminho').evaluateAll((l) => l.map((e) => [e.dataset.caminho, e.hasAttribute('data-vazio')])), [['base', true], ['saida', true], ['projeto', true]], `${nome}: os três campos, vazios`);
          assert.equal(await secaoDosCaminhos.locator('.cdc-falta, .cdc-linha, .vazio-a-mao').count(), 0, `${nome}: sem lacuna e sem caminho pela metade`);
          assert.doesNotMatch(await secaoDosCaminhos.innerText(), /Ligue a atração|sem caminhos|categoria|arte-ficticia/i, `${nome}: sem frase e sem exemplo`);
          assert.ok(await secaoDosCaminhos.locator('.cdc-caminho[data-vazio] .copiar-caminho-icone').evaluateAll((l) => l.length === 3 && l.every((b) => b.disabled)), `${nome}: o copiar travado no campo vazio`);
          for (const campo of ['Bases · EDIT RJ', 'Saída da arte', 'Projeto']) assert.equal(await secaoDosCaminhos.getByRole('combobox', { name: `O caminho: ${campo}` }).inputValue(), '', `${campo}: o campo aberto, vazio`);
          await capturarOCard(p, `${n++}-sem-atracao-${nome}`);
          // #300: o convite sem a frase de explicação, só o botão
          assert.equal((await painel.locator('.cu-convite').innerText()).trim(), 'Ligar a atração', 'o convite sem texto explicativo');
          // #294: digitar direto no campo, com o autocompletar: o começo conhecido pelo que se digita, o Tab aceita e as
          // pastas seguintes já se oferecem; nada se preenche sozinho
          const campoDaSaida = secaoDosCaminhos.getByRole('combobox', { name: 'O caminho: Saída da arte' });
          await campoDaSaida.click();
          assert.equal(await campoDaSaida.getAttribute('aria-expanded'), 'false', 'o campo vazio não abre a lista sozinho');
          await campoDaSaida.pressSequentially('ar');
          await secaoDosCaminhos.getByRole('option', { name: /arte-ficticia/ }).first().waitFor();
          await campoDaSaida.press('Tab');
          assert.equal(await campoDaSaida.inputValue(), '\\\\arte-ficticia\\', 'o Tab aceita o começo, com a barra no fim');
          await secaoDosCaminhos.getByRole('option', { name: 'PROMO' }).waitFor();
          await campoDaSaida.press('Tab');
          assert.equal(await campoDaSaida.inputValue(), '\\\\arte-ficticia\\PROMO');
          await campoDaSaida.pressSequentially('\\AV');
          assert.equal(await campoDaSaida.getAttribute('aria-expanded'), 'false', 'sem pasta conhecida que comece assim, nada');
          await campoDaSaida.pressSequentially('ULSOS');
          await campoDaSaida.press('Enter');
          await secaoDosCaminhos.locator('.cda-saida[data-completo][data-ajustado]').waitFor();
          assert.equal((await secaoDosCaminhos.locator('.cda-saida .cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), '\\\\arte-ficticia\\PROMO\\AVULSOS');
          // digitado, ele fica: o card aberto de novo mostra a saída; as bases e o projeto continuam vazios
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          await tocar(novela);
          await painel.locator('.cda-saida[data-completo][data-ajustado]').waitFor();
          assert.deepEqual(await secaoDosCaminhos.locator('.cdc-caminho[data-vazio]').evaluateAll((l) => l.map((e) => e.dataset.caminho)), ['base', 'projeto'], `${nome}: só o digitado deixa de ser vazio`);
          db.prepare("UPDATE producoes SET caminhos_a_mao = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run();
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          await tocar(novela);
          await secaoDosCaminhos.locator('.cda-saida[data-vazio]').waitFor();
          // #300: os "+ …" (o BotaoDeIncluir) sem sublinhado; ele aparece no hover e no foco do teclado, com o foco à vista
          const sublinhado = (l) => l.evaluate((e) => getComputedStyle(e).textDecorationLine);
          const maisArte = painel.getByRole('button', { name: '+ arte' });
          for (const rotulo of ['+ descrição', '+ arte', '+ alteração']) assert.equal(await sublinhado(painel.getByRole('button', { name: rotulo })), 'none', `${rotulo} sem sublinhado`);
          await maisArte.hover();
          assert.equal(await sublinhado(maisArte), 'underline', 'o sublinhado no hover');
          await p.mouse.move(2, 2);
          assert.equal(await sublinhado(maisArte), 'none');
          await painel.getByRole('button', { name: '+ descrição' }).focus();
          await p.keyboard.press('Tab');
          await p.keyboard.press('Shift+Tab');
          const foco = await painel.getByRole('button', { name: '+ descrição' }).evaluate((e) => ({ foco: e.matches(':focus-visible'), contorno: getComputedStyle(e).outlineStyle, linha: getComputedStyle(e).textDecorationLine }));
          assert.deepEqual(foco, { foco: true, contorno: 'solid', linha: 'underline' }, 'o foco do teclado à vista, com o sublinhado');
          await painel.locator('.cu-convite').getByRole('button', { name: 'Ligar a atração' }).click();
          await painel.getByRole('textbox', { name: 'Buscar atração' }).fill('festa');
          await painel.getByRole('option', { name: 'Festa na Praça' }).click();
          // #294: ligada a atração, os campos se preenchem pela regra, com as partes entrando
          await painel.locator('.cdc-caminho.novo').first().waitFor();
          await painel.locator('.cda-saida[data-completo]').waitFor();
          assert.equal(await secaoDosCaminhos.locator('.cdc-caminho[data-vazio]').count(), 0, `${nome}: ligada a atração, nenhum vazio`);
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          db.prepare("UPDATE producoes SET atracao = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run();
          await abrirAFesta();
          await painel.locator('.cda-saida[data-completo]').waitFor();
          // #349: o título usa a largura do card e só quebra quando não cabe: a claquete do exemplo numa linha
          await painel.locator('button.cu-titulo').click();
          await painel.getByRole('textbox', { name: 'Apelido da claquete' }).fill('VC NO BBB 1/12 (H)');
          await p.keyboard.press('Enter');
          const titulo = painel.locator('button.cu-titulo');
          await titulo.filter({ hasText: 'VC NO BBB 1/12' }).waitFor();
          const linhasDoTitulo = await titulo.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const tops = [...r.getClientRects()].filter((x) => x.width > 1).map((x) => x.top).sort((a, b) => a - b); return tops.filter((t, i) => !i || t - tops[i - 1] > 8).length; });
          assert.equal(linhasDoTitulo, 1, `${nome}: o título numa linha (${linhasDoTitulo})`);
          await capturarOCard(p, `${n++}-titulo-numa-linha-${nome}`);
          await painel.locator('.cu-original').getByRole('button', { name: 'voltar ao original' }).click();
          await painel.locator('.cu-original').waitFor({ state: 'detached' });
          // o estado do cabeçalho é um controle (#233): o balão das etapas muda a da arte, com a caixinha do desfazer
          const status = painel.locator('.cu-status');
          const antes = (await status.textContent()).trim();
          const outra = antes === 'Produzindo' ? 'Entrada' : 'Produzindo';
          await status.click();
          const balao = p.locator('.cu-balao-status');
          await balao.waitFor();
          // #349: "Etapa da produção" no lugar de "A etapa da arte"
          assert.match(await balao.innerText(), /^Etapa da produção/, 'o título do menu da etapa');
          assert.deepEqual(await textos(balao.locator('li .n')), ['Entrada', 'Produzindo', 'Entregue']);
          assert.equal(await balao.locator('[aria-current="true"] .n').textContent(), antes, 'a etapa atual marcada');
          await capturarOCard(p, `${n++}-status-${nome}`);
          await balao.locator('li button', { hasText: outra }).click();
          await painel.locator('.cu-status', { hasText: outra }).waitFor();
          await p.locator('.desfazer', { hasText: `Mudou para ${outra}` }).waitFor();
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await painel.locator('.cu-status', { hasText: antes }).waitFor();
        }
        const caminhos = await painel.locator('.caminhos-do-card .cda-caminho').evaluateAll((l) => l.map((e) => e.dataset.caminho));
        assert.deepEqual(caminhos, funcao === 'designer' ? ['base', 'saida', 'projeto'] : ['base', 'saida'], `${nome}: o editor não vê o projeto`);
        assert.equal((await painel.locator('.cda-saida .cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTANAPRAÇA');
        // #349: o projeto é só a pasta, sem o nome do arquivo (.aep), no que se vê e no que se copia
        if (funcao === 'designer') {
          assert.equal((await painel.locator('.cda-projeto .cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), '\\\\arte-ficticia\\PROMO\\PROJETOS\\FESTANAPRAÇA');
          assert.doesNotMatch(await painel.locator('.cda-projeto').innerText(), /\.aep/i, `${nome}: o projeto sem o .aep`);
        }
        assert.doesNotMatch(await painel.locator('.cda-base .cdc-texto').getAttribute('aria-label'), /\(A\)/, `${nome}: as bases sem o código das versões`);
        // o fogo é de quem é da arte
        assert.equal(await painel.locator('.cu-secao[data-secao="artes"] .cx').count() > 0, funcao === 'designer', `${nome}: o fogo só para a arte`);
        // #408: o "abrir a revisão" no pé do texto (no celular, dentro da seção do texto, recolhida de início); sem o Roteiro.
        // #417: no celular, com a seção recolhida, o mesmo pé também está na linha dela (dois no DOM): basta um
        await painel.locator('.cu-texto-pe .cu-texto-revisao').first().waitFor({ state: 'attached' });
        assert.equal(await painel.locator('.cu-secao[data-secao="roteiro"]').count(), 0, `${nome}: sem o "Roteiro · Ver"`);
        // o Trello: o ícone só para quem é da arte (e para a coordenação)
        assert.equal((await itensDoMenuDoCard(painel)).filter((i) => i.nome === 'Abrir no Trello').length, funcao === 'designer' ? 1 : 0, `${nome}: o Trello no menu "…"`);
        // o estado: a arte muda pelo cabeçalho; o editor, fora da Pauta, só lê
        assert.equal(await painel.locator('.cu-status').count(), funcao === 'designer' ? 1 : 0, `${nome}: o estado como controle`);
        // o pé: o Entregar e o Voltar são da arte
        assert.equal(await painel.locator('.cu-pe .prod-mudar').count() > 0, funcao === 'designer', `${nome}: a etapa só para a arte`);
        // a ficha: o editor só lê (sem o "+", sem o seletor da atração)
        assert.equal(await painel.getByRole('button', { name: 'Atribuir um designer' }).count(), funcao === 'designer' ? 1 : 0, `${nome}: o "+" dos designers`);
        assert.equal(await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').isDisabled(), funcao === 'editor', `${nome}: o seletor da atração`);
        assert.equal(await painel.getByRole('button', { name: 'Ligar a uma campanha' }).count(), funcao === 'designer' ? 1 : 0, `${nome}: o "+ campanha"`);
        if (tela === 'computador' && tema === 'light') {
          // o redator (#408: no pé do texto): a bolinha e o balão da pessoa (o lugar da foto e o nome completo); o editor
          // não tira ninguém
          const rita = painel.locator('.cu-texto-pe .cu-pessoa', { hasText: 'Rita' });
          await rita.click();
          const balao = p.locator('.cu-balao-pessoa');
          await balao.waitFor();
          assert.match(await balao.textContent(), /Rita Sousa.*Redator.*a foto virá do Microsoft 365/);
          assert.equal(await balao.locator('.cu-tirar').count(), 0, 'o redator não sai pelo balão');
          await capturarOCard(p, `${n++}-balao-da-pessoa-${nome}`);
          await p.keyboard.press('Escape');
          await balao.waitFor({ state: 'detached' });
          // as alterações (#234): a lista própria; a designer e o editor incluem (o editor não inclui arte do pedido)
          const secao = painel.locator('.cu-secao[data-secao="alteracoes"]');
          if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
          await secao.locator('.cu-dobra:not(.fechada)').waitFor();
          const texto = funcao === 'designer' ? 'sorteio dia 13' : 'selo a12';
          await secao.getByRole('button', { name: '+ alteração' }).click();
          await secao.getByRole('textbox', { name: 'O texto da alteração nova' }).fill(texto);
          await p.keyboard.press('Enter');
          const nova = secao.locator('li.alteracao', { hasText: texto.toUpperCase() });
          await nova.waitFor();
          assert.doesNotMatch(await nova.textContent(), /ALTERAÇÃO:/, 'a lista mostra a alteração sem o prefixo do checklist');
          assert.match(await secao.locator('.cu-conta').textContent(), /0 de \d/);
          assert.equal(await painel.getByRole('button', { name: '+ arte' }).count(), funcao === 'designer' ? 1 : 0, `${nome}: o editor não inclui arte do pedido`);
          // a nota: o balão de comentário da escrita, preso à alteração; escrita, o ícone fica cheio
          await nova.locator('.cu-nota').click();
          const balaoDaNota = secao.locator('.nota-da-alteracao .balao-comentario');
          await balaoDaNota.getByRole('textbox', { name: 'O seu comentário' }).fill(funcao === 'designer' ? 'Era dia 12: só troca a data.' : 'O selo mudou na grade.');
          await p.keyboard.press('Enter');
          await balaoDaNota.locator('.comentario-texto').waitFor();
          await nova.locator('.cu-nota.tem').waitFor();
          await capturarOCard(p, `${n++}-alteracoes-${nome}`);
          await balaoDaNota.getByRole('button', { name: 'Fechar a nota' }).click();
          if (funcao === 'designer') {
            // as etiquetas da arte (#237): a automática "Alteração" (a alteração não está pronta); pôr e tirar uma do quadro
            const sobre = painel.locator('.cu-sobre');
            await sobre.locator('.etiqueta-do-card.automatica', { hasText: 'Alteração' }).waitFor();
            // #349: na tela, as etiquetas da arte se chamam "Status"
            await sobre.getByRole('button', { name: 'Status' }).click();
            const balaoDasEtiquetas = p.locator('.cu-balao-etiquetas');
            assert.match(await balaoDasEtiquetas.innerText(), /^Status/, '#349: o balão se chama Status');
            assert.deepEqual(await textos(balaoDasEtiquetas.locator('li .n')), ['AGUARDANDO MATERIAL', 'CAIU'], 'as escolhas: as do quadro, sem o IGNORAR e sem as automáticas');
            await balaoDasEtiquetas.locator('li button', { hasText: 'AGUARDANDO MATERIAL' }).click();
            await sobre.locator('.etiqueta-do-card:not(.automatica)', { hasText: 'AGUARDANDO MATERIAL' }).waitFor();
            await p.locator('.desfazer', { hasText: 'Pôs a etiqueta' }).waitFor();
            // #391: o marcador (o status lido do Trello) saiu do cabeçalho: o Status não se repete
            assert.equal(await painel.locator('.cu-marcador').count(), 0, '#391: o cabeçalho do card aberto não repete o Status');
            await p.keyboard.press('Escape');
            await capturarOCard(p, `${n++}-etiquetas-arte-${nome}`);
            await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
            await sobre.locator('.etiqueta-do-card', { hasText: 'AGUARDANDO MATERIAL' }).waitFor({ state: 'detached' });
            // a automática troca: a alteração pronta tira a "Alteração"; a última arte marcada põe o "Em aprovação"
            await nova.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card', { hasText: 'Alteração' }).waitFor({ state: 'detached' });
            const hoje = painel.locator('.cu-secao[data-secao="artes"] li.pa-arte', { hasText: 'HOJE' });
            await hoje.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card.automatica', { hasText: 'Em aprovação' }).waitFor();
            await capturarOCard(p, `${n++}-etiqueta-automatica-${nome}`);
            await hoje.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card', { hasText: 'Em aprovação' }).waitFor({ state: 'detached' });
            // de volta: a alteração por fazer (a "Alteração" volta)
            await nova.locator('button.b').click();
            await sobre.locator('.etiqueta-do-card.automatica', { hasText: 'Alteração' }).waitFor();
          }
          if (funcao === 'designer') {
            // o card guarda a seção fechada, por pessoa: fecha as Artes, recarrega, continua fechada; e abre de novo
            await painel.getByRole('button', { name: 'Artes' }).click();
            await painel.locator('.cu-secao[data-secao="artes"].fechada').waitFor();
            await p.waitForTimeout(300);
            await p.reload();
            await abrirAFesta();
            await painel.locator('.cu-secao[data-secao="artes"].fechada').waitFor();
            await painel.locator('.cu-texto-pe .cu-texto-revisao').waitFor();
            await painel.getByRole('button', { name: 'Artes' }).click();
            await painel.locator('.cu-secao[data-secao="artes"]:not(.fechada)').waitFor();
            // a linha do tempo aberta, na largura toda
            await abrirOTempo(painel);
            await capturarOCard(p, `${n++}-linha-do-tempo-${nome}`);
            await painel.getByRole('button', { name: 'Linha do tempo' }).click();
          }
        }
        await osAnexos({ p, painel, funcao, tela, tema, nome, trelloFalso, capturar: (o) => capturarOCard(p, `${n++}-${o}-${nome}`) });
        if (tela === 'computador' && tema === 'light') await aDescricao({ p, painel, funcao, nome, db, festaId, chamadasAoTrello, capturar: (o) => capturarOCard(p, `${n++}-${o}-${nome}`) });
        await aDescricaoNaColuna({ p, painel, nome, tela, capturar: tela === 'tablet' ? null : (o) => capturarOCard(p, `${n++}-${o}-${nome}`) });
        if (celular) {
          await semRolagemDeLado(p, `${nome}: o card`);
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
          const caixa = await p.locator('.card-aberto').boundingBox();
          assert.ok(caixa.x <= 1 && Math.abs(caixa.width - 390) <= 1, `${nome}: a tela toda (${JSON.stringify(caixa)})`);
        }
        assert.deepEqual(await unhas(painel), [], `${nome}: nada de unha`);
        // #255: nenhum texto explicativo no lugar da lista vazia: sem alteração, só o "+ alteração"
        assert.doesNotMatch(await painel.innerText(), /nenhuma altera/i, `${nome}: sem o "nenhuma alteração"`);
        assert.deepEqual(await checksVerdes(p), [], `${nome}: nada de check verde`);
        assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${nome}: nada de check verde · sem letra à mão nem texto torto (#262)`);
        assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${`${nome}: nada de check verde`}`);
        await capturarOCard(p, `${n++}-producoes-${nome}`);
        assert.deepEqual(aoTrello, [], 'nada vai ao Trello pelo navegador');
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  // com o movimento reduzido, nada anima
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' });
  await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
  const painel = p.getByRole('dialog');
  await painel.locator('.cda-saida').waitFor();
  assert.equal(await painel.locator('.cda-saida').evaluate((e) => e.getAnimations().length), 0, 'com o movimento reduzido, o caminho não anima');
  assert.equal(await painel.locator('.cu-dobra').first().evaluate((e) => getComputedStyle(e).transitionDuration), '0s', 'a dobra não anima');
  assert.deepEqual(erros, []);
  await ctx.close();
  await semEscalaNoCard(navegador, url, api, db, festaId);
  await semPontoNoCard(navegador, url, api);
  console.log('ok: o card aberto universal nas Produções (#233): a ordem pelo papel, as duas colunas, os três caminhos pela atração, o redator e o balão, o "abrir a revisão" no pé do texto, as seções guardadas, e o editor só lendo, sem projeto, sem fogo e sem Trello');
}

/**
 * #222, o prazo da Produção: o deadline de verdade, com dia e hora, separado da exibição. #217: no card, o prazo só
 * aparece quando existe (sem o "sem prazo" e sem a exibição, que ficam no card aberto). A Lia, Designer, não define (o
 * prazo é texto, não botão). Como Produtora do design, abre o card e clica no prazo dele: o balão do prazo (o BalaoDeEscolha, sem a busca): as horas sugeridas e a outra, os próximos dias seguidos
 * (#293: com o domingo) e "outra data" e, no pé, a exibição. Escolhe 15h e um dia: o card mostra
 * "prazo <dia> · 15h" na hora, e a caixinha do desfazer volta ao "sem prazo". Define de novo (às 18h, a hora de
 * sempre), recarrega e o prazo fica; "Tirar o prazo" tira. O prazo que passou deixa o card atrasado (o prazo em
 * vermelho), e a exibição nunca atrasa nada. O Trello só recebe o due do card, com o dia e a hora (tirar limpa). A outra
 * hora é um campo de 24h ("16h30" vira "16:30"). No celular, o balão cabe na tela.
 */
async function oPrazo(navegador, url, chamadasAoTrello, db) {
  const CAP = process.env.CAPTURAS_DO_PRAZO || CAPTURAS;
  const foto = async (p, nome) => {
    if (!CAP) return;
    mkdirSync(CAP, { recursive: true });
    await p.waitForTimeout(400);
    await p.screenshot({ path: join(CAP, `${nome}.png`) });
  };
  const papelDaLia = db.prepare('SELECT papel FROM usuarios WHERE email = ?').get(LIA)?.papel ?? 'designer';
  db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%'").run();
  // #293: o balão de sempre, sem o prazo sugerido (que tem o passo dele, oPrazoSugerido): as entregues saem do histórico
  // do prazo enquanto este passo roda (a etapa de mentira só aqui, e volta no fim)
  const historico = db.prepare("SELECT id FROM producoes WHERE etapa = 'entregue'").all().map((l) => l.id);
  for (const id of historico) db.prepare("UPDATE producoes SET etapa = 'arquivada' WHERE id = ?").run(id);
  // a Designer não define: o prazo é texto
  {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    assert.equal(await festa.locator('.prod-prazo, .prazo-exibe').count(), 0, 'sem prazo, o card não mostra prazo nem a exibição');
    assert.equal(await p.getByText('sem prazo').count(), 0, 'nada de "sem prazo" no card');
    db.prepare("UPDATE producoes SET prazo_em = ? WHERE claquete LIKE 'Festa na Praça%'").run('2030-01-02T15:00:00.000Z');
    await p.reload();
    await festa.locator('.prod-prazo').waitFor();
    assert.equal(await festa.locator('button.prod-prazo').count(), 0, 'a Designer não define o prazo');
    db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
    await ctx.close();
  }
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await calmo(p);
    chamadasAoTrello.splice(0);
    assert.equal(await festa.locator('.prod-prazo, .prazo-exibe').count(), 0, 'sem prazo, nada no card');
    // sem prazo, define-se no card aberto, onde a exibição fica à parte
    const abrirOCard = async () => {
      await festa.locator('.prod-atracao').click();
      await p.locator('.card-aberto').waitFor();
      await calmo(p);
    };
    // pelo × (o Esc também fecharia a caixinha do desfazer)
    const fecharOCard = async () => {
      await p.locator('.card-aberto .card-aberto-fechar').click();
      await p.locator('.card-aberto').waitFor({ state: 'detached' });
    };
    await abrirOCard();
    const painel = p.locator('.card-aberto');
    // #441: a linha PRAZO da ficha, sem o "vai ao ar"; sem prazo, "sem prazo", que abre o balão para quem define
    assert.equal(await painel.locator('.prazo-exibe').count(), 0, 'sem o "vai ao ar" no card aberto');
    await painel.locator('.cu-linha-prazo').getByRole('button', { name: 'sem prazo' }).click();
    const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
    await balao.waitFor();
    assert.equal(await balao.locator('.cfg-escolher-busca').count(), 0, 'o balão do prazo não tem a busca');
    assert.deepEqual(await textos(balao.getByRole('radio')), ['12h', '15h', '18h', '20h']);
    assert.equal(await balao.getByRole('radio', { checked: true }).textContent(), '18h', 'sem prazo, a hora de sempre');
    // #293: os sete dias seguidos (com o domingo) e "outra data", o calendário do mês
    assert.equal(await balao.locator('li button').count(), 8, 'os próximos sete dias e "outra data"');
    assert.equal((await balao.locator('li button .n').first().textContent()).trim(), 'hoje');
    assert.equal((await balao.locator('li button .n').last().textContent()).trim(), 'outra data');
    // #293: sem a frase de antes ("Sem prazo, o card não atrasa."); no pé, só a exibição
    assert.match(await balao.locator('.prazo-pe').textContent(), /^exibe/);
    // a outra hora em 24h, no padrão do app (nunca "06:00 PM", o seletor do navegador)
    const outra = balao.getByRole('textbox', { name: 'Outra hora (24h)' });
    assert.equal(await outra.inputValue(), '18:00');
    await balao.getByRole('radio', { name: '15h' }).click();
    assert.equal(await outra.inputValue(), '15:00');
    await foto(p, `09-prazo-${nome}`);
    const dia = balao.locator('li button').nth(2);
    const rotulo = `${await nomeDoDia(dia)} · 15h`;
    await dia.click();
    await balao.waitFor({ state: 'detached' });
    await festa.locator('.prod-prazo', { hasText: `prazo ${rotulo}` }).waitFor();
    await p.locator('.desfazer', { hasText: 'Prazo de' }).waitFor();
    await foto(p, `09-prazo-${nome}-definido`);
    // o desfazer tira o prazo: o card não mostra mais nada
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await festa.locator('.prod-prazo').waitFor({ state: 'detached' });
    // de novo, às 18h (a hora de sempre), no card aberto; recarregar mantém
    await painel.locator('.cu-linha-prazo').getByRole('button', { name: 'sem prazo' }).click();
    await balao.locator('li button').nth(1).click();
    await festa.locator('.prod-prazo', { hasText: '· 18h' }).waitFor();
    await fecharOCard();
    await p.waitForTimeout(300);
    await p.reload();
    await festa.locator('.prod-prazo', { hasText: '· 18h' }).waitFor();
    // a outra hora escrita ("16h30") muda o prazo que já existe, com o balão aberto
    await festa.locator('button.prod-prazo').click();
    await balao.getByRole('textbox', { name: 'Outra hora (24h)' }).fill('16h30');
    await balao.getByRole('textbox', { name: 'Outra hora (24h)' }).press('Enter');
    await festa.locator('.prod-prazo', { hasText: '· 16h30' }).waitFor();
    assert.equal(await balao.getByRole('textbox', { name: 'Outra hora (24h)' }).inputValue(), '16:30');
    // com prazo, o balão tem "Tirar o prazo"; sem ele, o card não mostra prazo
    await balao.getByRole('button', { name: 'Tirar o prazo' }).click();
    await festa.locator('.prod-prazo').waitFor({ state: 'detached' });
    // o prazo que passou: atrasou (em vermelho); a exibição, que é depois, não muda nada
    db.prepare("UPDATE producoes SET prazo_em = ? WHERE claquete LIKE 'Show da Noite%'").run(new Date(Date.now() - 3_600_000).toISOString());
    await p.reload();
    const show = cardDe(p, 'Show da Noite');
    await show.locator('.prod-prazo.passou').waitFor();
    const [vermelho, falta] = await show.locator('.prod-prazo.passou b').evaluate((b) => [getComputedStyle(b).color, getComputedStyle(document.documentElement).getPropertyValue('--falta').trim()]);
    assert.ok(vermelho && falta, `o prazo atrasado em vermelho (${vermelho})`);
    assert.equal(await cardDe(p, 'Festa na Praça').locator('.prod-prazo.passou').count(), 0, 'sem prazo, nunca atrasa');
    await foto(p, `09-prazo-${nome}-atrasou`);
    db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Show da Noite%'").run();
    // o Trello só recebe: o due do card com o dia e a hora do prazo (15h de São Paulo é 18h UTC), e tirar limpa
    const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET'));
    assert.ok(escritas.length && escritas.every((c) => c.startsWith(`PUT /cards/${card(2)} ?due=`)), `só o due da Festa vai ao Trello (${escritas.join(' | ')})`);
    assert.ok(escritas.some((c) => c.endsWith('T18:00:00.000Z')) && escritas.some((c) => c.endsWith('T19:30:00.000Z')) && escritas.at(-1).endsWith('due=null'), `o due com a hora, e limpo ao tirar (${escritas.join(' | ')})`);
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // no celular: o balão cabe na tela, sem rolar para o lado (no card com prazo, o prazo é o botão)
  db.prepare("UPDATE producoes SET prazo_em = ? WHERE claquete LIKE 'Festa na Praça%'").run('2030-01-02T15:00:00.000Z');
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await festa.locator('button.prod-prazo').scrollIntoViewIfNeeded();
    await festa.locator('button.prod-prazo').click();
    const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
    await balao.waitFor();
    const caixa = await balao.boundingBox();
    assert.ok(caixa.x >= 0 && caixa.x + caixa.width <= 390, `o balão cabe na tela (${caixa.x}, ${caixa.width})`);
    await semRolagemDeLado(p, 'o balão do prazo no celular');
    await foto(p, '09-prazo-celular');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  for (const id of historico) db.prepare("UPDATE producoes SET etapa = 'entregue' WHERE id = ?").run(id);
  db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(papelDaLia, LIA);
  console.log('ok: o prazo da Produção (#222): só quem define clica; o balão com as horas e os dias; na hora, com o desfazer; fica ao recarregar; tirar; o atrasou só do prazo; a exibição à parte; o due no Trello com a hora; a outra hora em 24h; no celular, cabe');
}

/**
 * #293, o prazo sugerido pela exibição: com três entregues do SP (2 dias antes de ir ao ar) no histórico, o card aberto
 * da Festa (sem prazo) mostra, no lugar do "definir o prazo", a proposta tracejada (a dica "Sugerido pela exibição");
 * nada vai ao Trello até alguém aceitar. O calendário ao lado abre o balão: a sugestão no topo, com a marca "sugerido";
 * os sete dias seguidos, com o domingo; o sábado e o domingo com o "plantão"; a data à direita só no "hoje" e no
 * "amanhã"; sem a frase de antes. "outra data" troca a lista pelo calendário do mês, com as setas: um dia do mês que vem
 * vira o prazo (e o desfazer volta à sugestão). Um toque na sugestão aceita: vira o prazo, com a caixinha do desfazer, e
 * o due do card no Trello recebe o mesmo. As duas visões (o Produtor do design e o Produtor da edição), no computador e
 * no celular, claro e escuro; o Pedido avulso (a exibição da claquete escrita) e os Meus cards do Hoje, pela mesma peça.
 */
async function oPrazoSugerido(navegador, url, chamadasAoTrello, db) {
  const PASTA = process.env.CAPTURAS_293 || CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome, cheia = false) => {
    if (!PASTA) return;
    await p.waitForTimeout(350);
    await p.mouse.move(2, 2);
    await p.screenshot({ path: join(PASTA, `${nome}.png`), fullPage: cheia });
  };
  const papelDaLia = db.prepare('SELECT papel FROM usuarios WHERE email = ?').get(LIA)?.papel ?? 'designer';
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'produtor-edicao', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'produtor-edicao'").run(EDU, new Date().toISOString());
  db.prepare("UPDATE usuarios SET papel = 'produtor', pracas = NULL WHERE email = ?").run(LIA);
  db.prepare("UPDATE producoes SET prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  // o histórico: três entregues do SP, cada uma às 12h de São Paulo, 2 dias antes de ir ao ar
  const diaSP = (n) => new Date(Date.now() + n * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const em = new Date().toISOString();
  const inserir = db.prepare("INSERT INTO producoes (id, claquete, praca, etapa, artes, entrega_em, exibicao_em, arquivada, criada_em, atualizada_em) VALUES (?, ?, 'SP', 'entregue', '[]', ?, ?, 1, ?, ?)");
  for (const n of [1, 2, 3]) inserir.run(`historico-293-${n}`, `Antiga ${n}`, `${diaSP(-20 - n)}T15:00:00.000Z`, diaSP(-18 - n), em, em);
  const abrirAFesta = async (p, tocar) => {
    await p.locator('.prod-bloco').first().waitFor();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await tocar(sp);
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await festa.scrollIntoViewIfNeeded();
    await tocar(festa);
    const painel = p.locator('.card-aberto');
    await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
    return painel;
  };
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        chamadasAoTrello.splice(0);
        const painel = await abrirAFesta(p, tocar);
        assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
        const sugerido = painel.locator('.cu-linha button.prod-prazo.sugerido');
        await sugerido.waitFor();
        assert.equal(await sugerido.getAttribute('title'), 'Sugerido pela exibição');
        assert.match((await sugerido.textContent()).replace(/\s+/g, ' ').trim(), /^prazo (hoje|amanhã|[a-zá]{3} \d{1,2}\/\d{1,2}) · 18h$/, `${nome}: a sugestão no lugar do "definir o prazo"`);
        assert.equal(await painel.getByRole('button', { name: 'definir o prazo' }).count(), 0, `${nome}: sem o "definir o prazo"`);
        assert.equal(await sugerido.evaluate((b) => getComputedStyle(b).borderTopStyle), 'dashed', `${nome}: a sugestão tracejada`);
        await semRolagemDeLado(p, `${nome}: a sugestão`);
        if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-sugestao.png`));
        // o balão, pelo calendário ao lado: a sugestão no topo
        await tocar(painel.getByRole('button', { name: 'Escolher o prazo' }));
        const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
        await balao.waitFor();
        const itens = balao.locator('li button');
        assert.equal(await itens.count(), 9, `${nome}: a sugestão, os sete dias e "outra data"`);
        assert.equal((await itens.first().locator('.cfg-escolher-marca').textContent()).trim(), 'sugerido');
        assert.equal(await balao.locator('.cfg-escolher-marca', { hasText: 'plantão' }).count(), 2, `${nome}: o plantão no sábado e no domingo`);
        assert.equal(await balao.locator('li .nota').count(), 2, `${nome}: a data à direita só no "hoje" e no "amanhã"`);
        assert.equal(await balao.getByText('Sem prazo, o card não atrasa.').count(), 0, `${nome}: sem a frase`);
        const caixa = await balao.boundingBox();
        assert.ok(caixa.x >= 0 && caixa.x + caixa.width <= p.viewportSize().width, `${nome}: o balão cabe na tela`);
        await foto(p, `${nome}-balao`);
        // o calendário do mês, para os prazos longos
        await tocar(balao.locator('li button', { hasText: 'outra data' }));
        await balao.locator('.prazo-calendario').waitFor();
        await tocar(balao.getByRole('button', { name: 'Próximo mês' }));
        await foto(p, `${nome}-calendario`);
        if (funcao === 'designer' && tela === 'computador' && tema === 'light') {
          // um dia do mês que vem vira o prazo; o desfazer volta à sugestão
          const mes = await balao.locator('.prazo-calendario-mes').textContent();
          await balao.locator('.prazo-calendario-dia', { hasText: /^15$/ }).click();
          await balao.waitFor({ state: 'detached' });
          const definido = painel.locator('.cu-linha .prod-prazo:not(.sugerido)');
          await definido.waitFor();
          assert.match(await definido.textContent(), /15\/\d{1,2} · 18h/, `o dia 15 de ${mes} vira o prazo`);
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await sugerido.waitFor();
          // um toque aceita a sugestão: o prazo, a caixinha do desfazer e o due no Trello
          chamadasAoTrello.splice(0);
          const texto = (await sugerido.locator('b').textContent()).trim();
          await sugerido.click();
          await painel.locator('.cu-linha .prod-prazo.definir', { hasText: texto }).waitFor();
          await p.locator('.desfazer', { hasText: 'Prazo de' }).waitFor();
          await foto(p, `${nome}-aceito`);
          const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET'));
          assert.equal(escritas.length, 1, `o aceito vai ao Trello uma vez (${escritas.join(' | ')})`);
          assert.match(escritas[0], new RegExp(`^PUT /cards/${card(2)} \\?due=\\d{4}-\\d{2}-\\d{2}T21:00:00\\.000Z$`), 'o due do card recebe o prazo aceito (18h de São Paulo)');
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await sugerido.waitFor();
        } else {
          await p.keyboard.press('Escape');
          await balao.waitFor({ state: 'detached' });
          // a sugestão sozinha não vai ao Trello
          assert.deepEqual(chamadasAoTrello.filter((c) => !c.startsWith('GET') && c.includes('due=')), [], `${nome}: a sugestão não vai ao Trello`);
        }
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA)
    for (const tela of ['computador', 'celular'])
      for (const tema of ['claro', 'escuro']) await ladoALado(navegador, PASTA, `${tela}-${tema}-sugestao`, [`designer-${tela}-${tema}-sugestao`, `editor-${tela}-${tema}-sugestao`]);

  // o Pedido avulso: a exibição da claquete escrita pela pessoa sugere o prazo, pela mesma peça
  db.prepare('DELETE FROM rascunhos_do_pedido').run();
  for (const tema of ['light', 'dark']) {
    const n = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema });
    await p.locator('.prod-bloco').first().waitFor();
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await sp.click();
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
    await p.waitForLoadState('networkidle');
    await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso').waitFor();
    await painel.locator('.cu-pracas [role="radio"][aria-checked="true"]', { hasText: 'SP' }).waitFor();
    await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(`ESTREIA DA SEMANA ${dm(6)} SP`);
    await painel.getByRole('button', { name: '+ arte' }).click();
    await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill('vinheta');
    await p.keyboard.press('Enter');
    const sugerido = painel.locator('.cu-linha button.prod-prazo.sugerido');
    await sugerido.waitFor();
    await p.keyboard.press('Escape');
    await p.mouse.move(2, 2);
    await foto(p, `pedido-computador-${n}-sugestao`);
    const texto = (await sugerido.locator('b').textContent()).trim();
    await sugerido.click();
    await painel.locator('.cu-linha .prod-prazo.definir', { hasText: `prazo ${texto}` }).waitFor();
    await foto(p, `pedido-computador-${n}-aceito`);
    assert.deepEqual(erros, []);
    await ctx.close();
    db.prepare('DELETE FROM rascunhos_do_pedido').run();
  }

  // os Meus cards do Hoje: a Lia na Festa, a sugestão no item, pela mesma peça
  db.prepare("UPDATE producoes SET designers = '[\"Lia Moraes\"]', etapa = 'produzindo' WHERE claquete LIKE 'Festa na Praça%'").run();
  for (const [tela, opcoes] of TELAS)
    for (const tema of ['light', 'dark']) {
      const n = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/');
      const item = p.locator('.hoje-lista .prod-card', { has: p.locator('.prod-claquete', { hasText: 'Festa na Praça' }) });
      await item.waitFor();
      const sugerido = item.locator('button.prod-prazo.sugerido');
      await sugerido.waitFor();
      await item.scrollIntoViewIfNeeded();
      await foto(p, `hoje-${n}-sugestao`);
      await semRolagemDeLado(p, `o Hoje ${n}`);
      if (tela === 'computador' && tema === 'light') {
        const texto = (await sugerido.locator('b').textContent()).trim();
        await sugerido.click();
        await item.locator('.prod-prazo.definir', { hasText: `prazo ${texto}` }).waitFor();
        await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
        await sugerido.waitFor();
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  db.prepare("UPDATE producoes SET designers = '[]', etapa = 'entrada', prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  db.prepare("DELETE FROM producoes WHERE id LIKE 'historico-293-%'").run();
  db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(papelDaLia, LIA);
  console.log('ok: o prazo sugerido (#293): a proposta tracejada no card aberto (as duas visões), no pedido e no Hoje; o balão com a sugestão no topo, o domingo, o plantão e o calendário do mês; aceitar vai ao due do Trello; o desfazer volta à sugestão');
}

async function oCardAberto(navegador, url, chamadasAoTrello, db) {
  // #222: a Lia define o prazo como Produtora do design (o Designer não tem a permissão do prazo)
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  // o palco: a Festa e a Novela com as artes de sempre, sem prazo mudado, sem atração escolhida, sem designer
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = '[]', artes_marcadas = '[]', artes_apagadas = '[]', artes_novas = '[]', fogo_das_artes = '{}', atracao = NULL, prazo_em = NULL WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Novela Sinfonia%'").run();
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await calmo(p);
    chamadasAoTrello.splice(0);
    const doCard = await festa.boundingBox();
    // o painel cresce do card (FLIP): a animação dele começa no tamanho do card e termina no dele
    await p.evaluate(() => {
      window.__flip = [];
      const animar = Element.prototype.animate;
      Element.prototype.animate = function (quadros, op) {
        if (this.classList.contains('card-aberto')) window.__flip.push(quadros.map((q) => q.transform ?? ''));
        return animar.call(this, quadros, op);
      };
    });
    await festa.locator('.prod-atracao').click();
    const painel = p.getByRole('dialog');
    await painel.waitFor();
    // (no modo estrito do React o efeito roda duas vezes: vale a última animação, a que fica)
    const flip = await p.evaluate(() => window.__flip);
    const abriu = flip.length;
    const escala = Number(/scale\(([\d.]+)/.exec(flip.at(-1)?.[0] ?? '')?.[1]);
    assert.ok(Math.abs(escala - doCard.width / Math.min(1180, COMPUTADOR - 48)) < 0.02 && flip.at(-1)[1] === 'none', `o painel nasce do card (${JSON.stringify(flip)}; o card tem ${doCard.width}px)`);
    await painel.locator('.pa-arte').first().waitFor();
    await painel.evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().endTime !== Infinity).map((a) => a.finished)));
    const caixa = await painel.boundingBox();
    // #408 (a C do #409): o card com o texto do roteiro (a Festa tem o Roteiro ligado) abre com 1180 px, já na largura certa
    assert.ok(Math.abs(caixa.width - Math.min(1180, COMPUTADOR - 48)) <= 1 && Math.abs(caixa.x + caixa.width / 2 - COMPUTADOR / 2) <= 1, `${nome}: o card universal (#233) com o texto, de 1180 px, no centro (${JSON.stringify(caixa)})`);
    // #233: a V1 não aparece; o clique no título edita o apelido (o Esc desiste sem fechar o card); "dar as versões" escondido
    assert.equal(await painel.locator('.pa-versao').count(), 0, 'a V1 não aparece');
    assert.ok(!(await painel.locator('h2').textContent()).includes('V1'), 'a versão não vai para o título');
    assert.equal(await painel.getByRole('button', { name: /dar as versões/ }).count(), 0, '"dar as versões" escondido');
    await painel.locator('button.cu-titulo').click();
    await painel.getByRole('textbox', { name: 'Apelido da claquete' }).press('Escape');
    await painel.locator('#prod-aberta-titulo').waitFor();
    // as artes: a bolinha laranja numerada e o fogo (o Roteiro ligado)
    assert.deepEqual(await textos(painel.locator('.pa-arte .num')), ['1']);
    const bolinha = await painel.locator('.pa-arte .b').first().evaluate((e) => getComputedStyle(e).backgroundColor);
    const laranja = await p.evaluate(() => { const d = document.createElement('i'); d.style.color = 'var(--ultra)'; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; });
    assert.equal(bolinha, laranja, 'a bolinha é laranja');
    await painel.locator('.pa-arte .cx').first().waitFor();
    // a linha do tempo começa fechada
    assert.equal(await painel.getByRole('button', { name: 'Linha do tempo' }).getAttribute('aria-expanded'), 'false', 'a linha do tempo começa fechada');
    if (tema === 'light') {
      // a atração: a busca do cadastro
      await painel.getByRole('button', { name: 'Atração' }).click();
      await painel.getByRole('textbox', { name: 'Buscar atração' }).fill('dom');
      await painel.getByRole('option', { name: 'Domingo Show' }).click();
      await painel.locator('.pa-valor', { hasText: 'Domingo Show' }).waitFor();
      await festa.locator('.prod-atracao', { hasText: 'Domingo Show' }).waitFor();
      // o prazo (#222): o balão do prazo (o mesmo do card), o quinto dia, às 18h; #293: com o histórico, o balão abre
      // pelo calendário ao lado da sugestão, que fica no topo da lista (os dias são os botões com o dia no valor)
      await painel.getByRole('button', { name: /^(sem prazo|definir o prazo|Escolher o prazo)$/ }).click();
      const balao = p.getByRole('dialog', { name: /^Prazo de Festa na Praça/ });
      const dia = balao.locator('li button[data-valor^="20"]').nth(4);
      const rotulo = `${await nomeDoDia(dia)} · 18h`;
      await dia.click();
      await painel.locator('.cu-linha .prod-prazo', { hasText: rotulo }).waitFor();
      await festa.locator('.prod-prazo', { hasText: rotulo }).waitFor();
      // o designer: atribuir o Caio e tirar de novo
      await painel.getByRole('button', { name: 'Atribuir um designer' }).click();
      await p.locator('.cu-balao-designer li button', { hasText: 'Caio Prates' }).click();
      await painel.locator('.cu-pessoa', { hasText: 'Caio' }).waitFor();
      await p.waitForTimeout(350);
      await capturar(p, `20-card-aberto-${nome}-campos`);
      // #233: o clique no designer abre o balão da pessoa, com o "Tirar da Produção"
      await painel.locator('.cu-pessoa', { hasText: 'Caio' }).click();
      await p.locator('.cu-balao-pessoa', { hasText: 'a foto virá do Microsoft 365' }).waitFor();
      await p.getByRole('button', { name: 'Tirar Caio Prates' }).click();
      await painel.locator('.cu-pessoa', { hasText: 'Caio' }).waitFor({ state: 'detached' });
      // o fogo sobe um nível
      await painel.locator('.pa-arte .cx').first().click();
      await painel.locator('.pa-arte .cx .fogo.n2').first().waitFor();
      // a linha do tempo abre (deslizando) com o que a Lia fez
      await painel.getByRole('button', { name: 'Linha do tempo' }).click();
      // #441: a caixa da linha do tempo abre deslizando (no fim da coluna do texto, ou no card todo)
      const tempo = painel.locator('.cu-gaveta');
      assert.match(await tempo.evaluate((e) => getComputedStyle(e).transitionProperty), /flex-basis|height/, 'a linha do tempo abre deslizando');
      await painel.locator('.cu-tempo-caixa .lt-lista li').first().waitFor();
      const frases = await frasesDoTempo(painel);
      for (const f of ['Lia Moraes ligou a atração Domingo Show', 'Lia Moraes atribuiu Caio Prates', 'Lia Moraes tirou Caio Prates']) assert.ok(frases.includes(f), `a linha do tempo diz "${f}" (${frases.join(' · ')})`);
      assert.ok(frases.some((f) => f.startsWith('Lia Moraes definiu o prazo: ')) && frases.some((f) => /^Lia Moraes mudou o fogo de HOJE para média$/.test(f)), `o prazo e o fogo na linha do tempo (${frases.join(' · ')})`);
      await p.waitForTimeout(350);
      await capturar(p, `21-card-aberto-${nome}-linha-do-tempo`);
      await painel.getByRole('button', { name: 'Linha do tempo' }).click();
      await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
      const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET'));
      // o prazo (#222): o PROMeiro é o dono, e o due do card recebe o dia e a hora (18h de São Paulo é 21h UTC)
      assert.ok(escritas.some((c) => c.startsWith(`PUT /cards/${card(2)} ?due=`) && c.endsWith('T21:00:00.000Z')), `o prazo vai ao due do Trello (${escritas.join(' | ')})`);
      assert.ok(escritas.includes(`POST /cards/${card(2)}/idMembers ?value=membroCaio`) && escritas.includes(`DELETE /cards/${card(2)}/idMembers/membroCaio`), `o Caio entra e sai do card (${escritas.join(' | ')})`);
    }
    await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
    // volta para o card: a animação ao contrário, que termina no tamanho do card
    await p.waitForFunction((n) => window.__flip.length > n, abriu);
    const volta = await p.evaluate(() => window.__flip.at(-1));
    assert.ok(volta[0] === 'none' && /scale/.test(volta[1]), `o painel volta para o card (${JSON.stringify(volta)})`);
    await painel.waitFor({ state: 'detached' });
    await p.waitForFunction(() => document.activeElement?.matches('.prod-card') && document.activeElement.textContent.includes('Festa na Praça'));

    // a Novela: marcar, apagar, desfazer e "+ arte", com o checklist do card espelhando
    chamadasAoTrello.splice(0);
    const novela = cardDe(p, 'Novela Sinfonia');
    await novela.locator('.prod-atracao').click();
    await painel.locator('.pa-arte').first().waitFor();
    assert.deepEqual(await textos(painel.locator('.pa-arte .txt')), tema === 'light' ? ['HOJE', 'AMANHÃ'] : ['HOJE', 'AMANHÃ', 'VINHETA 5"']);
    // #174: a Novela não tem Roteiro, e toda arte tem o fogo do mesmo jeito (começa na vela)
    const fogos = () => painel.locator('.pa-arte').evaluateAll((l) => l.map((e) => e.querySelector('.cx .fogo')?.getAttribute('class') ?? 'sem fogo'));
    assert.deepEqual(await fogos(), tema === 'light' ? ['fogo n1', 'fogo n1'] : ['fogo n1', 'fogo n2', 'fogo n1'], `${nome}: o fogo em todas as artes da Novela, sem Roteiro`);
    await asColunasDasArtes(painel, nome, chamadasAoTrello, db);
    if (tema === 'light') {
      await painel.locator('.pa-arte', { hasText: 'HOJE' }).locator('button.b').click();
      await painel.locator('.pa-arte.marcada .riscado-mao').waitFor();
      assert.equal((await painel.locator('.cu-secao[data-secao="artes"] .cu-conta').textContent()).trim(), '1 de 2');
      await esperarAsArtes(novela, '1/2 artes');
      // apagar: a linha recolhe; o "Desfazer" traz de volta
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).hover();
      await passaPelaVaga(p, 'saindo', '.pa-arte', 'AMANHÃ', () => painel.getByRole('button', { name: 'Apagar AMANHÃ' }).click());
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).waitFor({ state: 'detached' });
      await p.locator('.desfazer', { hasText: 'Apagou AMANHÃ' }).waitFor();
      // #171: a caixinha do apagar é a mesma das outras, no mesmo lugar: embaixo, no meio da janela, fora do card
      const lugar = await p.locator('.desfazer').evaluate((c) => ({ dentro: !!c.closest('[role="dialog"]'), meio: Math.abs(c.getBoundingClientRect().left + c.getBoundingClientRect().width / 2 - innerWidth / 2), baixo: innerHeight - c.getBoundingClientRect().bottom }));
      assert.ok(!lugar.dentro && lugar.meio < 2 && lugar.baixo >= 14 && lugar.baixo <= 26, `a caixinha do apagar no lugar das outras (${JSON.stringify(lugar)})`);
      await capturar(p, `22-card-aberto-${nome}-apagou`);
      await passaPelaVaga(p, 'entrando', '.pa-arte', 'AMANHÃ', () => p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click());
      await esperarAsArtes(novela, '1/2 artes');
      // "+ arte"
      await painel.getByRole('button', { name: '+ arte' }).click();
      await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill('vinheta 5"');
      await p.keyboard.press('Enter');
      await painel.locator('.pa-arte', { hasText: 'VINHETA 5"' }).waitFor();
      await esperarAsArtes(novela, '1/3 artes');
      // #174: a arte nova também tem fogo; o clique no da AMANHÃ sobe um nível, guardado na Produção
      await painel.locator('.pa-arte', { hasText: 'VINHETA 5"' }).locator('.cx .fogo.n1').waitFor();
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('.cx').click();
      await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('.cx .fogo.n2').waitFor();
      await p.waitForTimeout(300);
      assert.deepEqual(JSON.parse(db.prepare("SELECT fogo_das_artes FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get().fogo_das_artes), { AMANHA: 2 }, 'o fogo da Novela fica na Produção');
      // (as etiquetas automáticas do card, #237, também vão ao Trello quando as artes mudam: o espelho delas tem os testes dele)
      const escritas = chamadasAoTrello.filter((c) => !c.startsWith('GET') && !c.includes('/idLabels'));
      assert.deepEqual(
        escritas.map((c) => c.replace(/item\d+/, 'item')),
        [`PUT /cards/${card(4)}/checkItem/item ?state=complete`, `DELETE /checklists/lista-${card(4)}/checkItems/item`, `POST /checklists/lista-${card(4)}/checkItems ?name=AMANHÃ&pos=bottom`, `POST /checklists/lista-${card(4)}/checkItems ?name=VINHETA 5"&pos=bottom`],
        'o checklist do card espelha: marcar, apagar, desfazer e incluir',
      );
      assert.ok(chamadasAoTrello.filter((c) => c.startsWith('GET')).every((c) => [`/1/cards/${card(4)}`, `/1/cards/${card(4)}/checklists`].includes(new URL(c.slice(4)).pathname)), 'a única leitura é o checklist do card que muda');
    }
    await capturar(p, `23-card-aberto-${nome}-artes`);
    // nada de unha nem de check verde
    const unhas = await painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => parseFloat(getComputedStyle(e).borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(getComputedStyle(e).boxShadow)).map((e) => e.className));
    assert.deepEqual(unhas, [], 'nada de unha');
    const verdes = await painel.evaluate((raiz) =>
      // a BolinhaDeEstado do entregue (#403: na linha do tempo, a etapa Entregue e o "entregou") é o estado, não um check
      [...raiz.querySelectorAll('*:not(.bolinha-estado)')].filter((e) => {
        const [r, g, b] = (getComputedStyle(e).backgroundColor.match(/\d+(\.\d+)?/g) ?? [0, 0, 0]).map(Number);
        const [cr, cg, cb] = (getComputedStyle(e).color.match(/\d+(\.\d+)?/g) ?? [0, 0, 0]).map(Number);
        return (g > r + 40 && g > b + 40) || (e.closest('.b') && cg > cr + 40 && cg > cb + 40);
      }).map((e) => e.className),
    );
    assert.deepEqual(verdes, [], 'nada de check verde');
    await p.keyboard.press('Escape');
    await painel.waitFor({ state: 'detached' });
    await semRolagemDeLado(p, `card aberto ${nome}`);
    assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // o celular: a tela toda, claro e escuro
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(cel.p, 'Festa na Praça').locator('.prod-claquete').tap();
    const painel = cel.p.getByRole('dialog');
    await painel.locator('.pa-arte').first().waitFor();
    await painel.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
    const caixa = await painel.boundingBox();
    assert.ok(caixa.x <= 1 && Math.abs(caixa.width - 390) <= 1, `celular ${nome}: a tela toda (${JSON.stringify(caixa)})`);
    await semRolagemDeLado(cel.p, `celular ${nome} com o card aberto`);
    const fechar = await painel.getByRole('button', { name: 'Fechar a Produção' }).boundingBox();
    assert.ok(fechar.width >= DEDO && fechar.height >= DEDO, 'o X no tamanho do dedo');
    await abrirOTempo(painel, true);
    await painel.locator('.cu-tempo-caixa .lt-lista li').first().waitFor();
    await cel.p.waitForTimeout(400);
    if (CAPTURAS) await painel.screenshot({ path: join(CAPTURAS, `24-card-aberto-celular-${nome}.png`) });
    await painel.getByRole('button', { name: 'Fechar a Produção' }).tap();
    await painel.waitFor({ state: 'detached' });
    assert.deepEqual(cel.erros, []);
    await cel.ctx.close();
  }
  console.log('ok: o card aberto (#160): no centro, crescendo do card e voltando; a versão no detalhe; a linha do tempo fechada; atração, prazo (com a hora, #222) e designers vão ao Trello e à linha do tempo; marcar, apagar, desfazer e "+ arte" no checklist; o fogo; sem unha e sem verde; no celular, a tela toda');
}

/** #160: o vídeo do card aberto (VIDEO=pasta): abrir crescendo do card, a linha do tempo abrindo, riscar, apagar e
    desfazer, o fogo, e a volta para o card. */
async function filmarOCardAberto(navegador, url, db) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  db.prepare("UPDATE producoes SET artes_marcadas = '[]', artes_apagadas = '[]', artes_novas = '[]' WHERE claquete LIKE 'Novela Sinfonia%'").run();
  const ctx = await navegador.newContext({
    extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA },
    viewport: { width: COMPUTADOR, height: 860 },
    recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 860 } },
    colorScheme: 'light',
  });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
  const p = await ctx.newPage();
  await p.goto(`${url}#/designer/producoes`);
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await p.waitForTimeout(1200);
  const painel = p.getByRole('dialog');
  // abrir a Festa (cresce do card), o fogo, a linha do tempo, fechar (volta para o card)
  await cardDe(p, 'Festa na Praça').locator('.prod-atracao').click();
  await p.waitForTimeout(900);
  await painel.locator('.pa-arte .cx').first().click();
  await p.waitForTimeout(900);
  await painel.getByRole('button', { name: 'Linha do tempo' }).click();
  await p.waitForTimeout(1100);
  await painel.getByRole('button', { name: 'Linha do tempo' }).click();
  await p.waitForTimeout(900);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(900);
  // a Novela: riscar, apagar, desfazer, voltar a fazer
  await cardDe(p, 'Novela Sinfonia').locator('.prod-atracao').click();
  await p.waitForTimeout(900);
  await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('button.b').click();
  await p.waitForTimeout(1200);
  await painel.locator('.pa-arte', { hasText: 'HOJE' }).hover();
  await p.waitForTimeout(300);
  await painel.getByRole('button', { name: 'Apagar HOJE' }).click();
  await p.waitForTimeout(1200);
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  await p.waitForTimeout(1200);
  await painel.locator('.pa-arte', { hasText: 'AMANHÃ' }).locator('button.b').click();
  await p.waitForTimeout(900);
  await painel.getByRole('button', { name: /prazo/ }).first().click();
  await p.waitForTimeout(700);
  await p.getByRole('dialog', { name: /^Prazo de / }).locator('li button').nth(3).click();
  await p.waitForTimeout(900);
  await p.mouse.click(60, 600);
  await p.waitForTimeout(1200);
  const video = p.video();
  await ctx.close();
  renameSync(await video.path(), join(VIDEO, 'card-aberto.webm'));
  console.log(`ok: o vídeo do card aberto em ${VIDEO}`);
}

/**
 * #239: toda coluna vazia fica fina, com e sem espaço (antes, #167, só a Produzindo e só quando faltava largura): a 1920 px
 * com duas praças abertas e a 1280 px com três, a coluna sem card é estreita, com o nome na vertical e o zero, sem o
 * "nada aqui"; a com card, larga. A troca desliza (a mesma lista de larguras do #159).
 */
async function produzindoComEspaco(navegador, url, db, api) {
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%'").run();
  const preferir = (recolhidos) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': recolhidos, 'producoes.ordem': [] }) });
  const colunas = (p) =>
    p.locator('.prod-bloco:not(.recolhido) .prod-coluna').evaluateAll((cs) => cs.map((c) => ({ coluna: `${c.closest('.prod-bloco').dataset.praca}/${c.dataset.coluna}`, cards: Number(c.querySelector('h3 .prod-conta').textContent), fina: c.classList.contains('fina'), w: c.getBoundingClientRect().width, nada: c.querySelector('.prod-nada') ? getComputedStyle(c.querySelector('.prod-nada')).display : 'none' })));
  const certas = async (p, onde) => {
    for (const c of await colunas(p)) assert.ok(c.cards ? !c.fina && c.w > 150 : c.fina && c.w < 50 && c.nada === 'none', `${onde}: ${c.coluna}, a vazia fina e a com card larga (${JSON.stringify(c)})`);
  };
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    await preferir(['G5', 'INTER']);
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await p.locator('.prod-bloco').first().waitFor();
    await quieta(p);
    await certas(p, '1920 px, duas praças');
    await capturar(p, `30-producoes-1920-duas-pracas-${nome}`);
    await ctx.close();
    assert.deepEqual(erros, []);
    await preferir(['INTER']);
    const tres = await abrir(navegador, url, { viewport: { width: 1280, height: 1000 }, colorScheme: tema });
    await tres.p.locator('.prod-bloco').first().waitFor();
    await quieta(tres.p);
    await tres.p.locator('.prod-bloco[data-praca="SP"].recolhido').click().catch(() => {});
    await tres.p.waitForFunction(() => !document.querySelector('.prod-bloco[data-praca="SP"]').classList.contains('recolhido'));
    await quieta(tres.p);
    await certas(tres.p, '1280 px, três praças');
    await capturar(tres.p, `31-producoes-1280-tres-pracas-${nome}`);
    assert.deepEqual(tres.erros, []);
    await tres.ctx.close();
  }
  await preferir([]);
  console.log('ok: #239: toda coluna vazia fica fina (com o nome na vertical, sem o "nada aqui"), com e sem espaço');
}

/** #167: o vídeo do acabamento (VIDEO=pasta): o hover dos cards (só a borda), a área rolando (
    o cabeçalho baixa, a fenda aparece) e voltando, e a janela que alarga (a Produzindo vazia se abre). */
async function filmarOAcabamento(navegador, url, api) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [] }) });
  for (const tema of ['light', 'dark']) {
    const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: COMPUTADOR, height: 560 }, recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 560 } }, colorScheme: tema });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    const p = await ctx.newPage();
    await p.goto(`${url}#/designer/producoes`);
    await p.locator('.prod-card').first().waitFor();
    await p.waitForTimeout(1000);
    for (const c of ['Festa na Praça', 'Show da Noite', 'Novela Sinfonia']) {
      await cardDe(p, c).locator('.prod-atracao').hover();
      await p.waitForTimeout(500);
    }
    await p.mouse.move(700, 300);
    for (let y = 0; y <= 360; y += 20) {
      await p.mouse.wheel(0, 20);
      await p.waitForTimeout(40);
    }
    await p.waitForTimeout(900);
    for (let y = 0; y <= 380; y += 20) {
      await p.mouse.wheel(0, -20);
      await p.waitForTimeout(40);
    }
    await p.waitForTimeout(900);
    await p.setViewportSize({ width: COMPUTADOR, height: 560 });
    const video = p.video();
    await ctx.close();
    renameSync(await video.path(), join(VIDEO, `acabamento-${tema === 'dark' ? 'escuro' : 'claro'}.webm`));
  }
  console.log(`ok: o vídeo do acabamento em ${VIDEO}`);
}

/* ---------- #178: as campanhas ---------- */
/** O "+N" e a etiqueta no card de Produções, ligar e criar pelo card aberto, tirar com a caixinha de desfazer, a linha
    do tempo, e quem não tem o papel só vê. Nada vai ao Trello. Sem "unha": o tom vai na bolinha e no fundo. */
async function asCampanhas(navegador, url, chamadasAoTrello, db) {
  db.prepare('DELETE FROM campanhas_producoes').run();
  db.prepare('DELETE FROM campanhas').run();
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.waitFor();
    await calmo(p);
    chamadasAoTrello.splice(0);
    const painel = p.getByRole('dialog');
    if (tema === 'light') {
      assert.equal(await festa.locator('.campanha').count(), 0, 'sem campanha, sem etiqueta');
      await festa.locator('.prod-atracao').click();
      await painel.locator('.pa-arte').first().waitFor();
      // criar pela busca: "+ Nova campanha" com o nome buscado
      for (const [i, n] of ['Lançamento Domingo', 'AESP Verão', 'Chamadas de elenco'].entries()) {
        await painel.getByRole('button', { name: 'Ligar a uma campanha' }).click();
        await painel.getByRole('textbox', { name: 'Buscar campanha' }).fill(n);
        await painel.getByRole('button', { name: '+ Nova campanha' }).click();
        await painel.locator('.campanhas-do-card .campanha', { hasText: n }).waitFor();
        if (i === 0) {
          // a etiqueta chega carimbada no card da lista
          await festa.locator('.campanhas.compacta .campanha.chegou', { hasText: n }).waitFor();
          await p.waitForTimeout(120);
          await capturar(p, `40-campanha-${nome}-carimbo`);
        }
      }
      assert.deepEqual(await textos(painel.locator('.campanhas-do-card .campanha-nome')), ['Lançamento Domingo', 'AESP Verão', 'Chamadas de elenco']);
      // no card: a primeira e "+2", com as outras no título
      assert.deepEqual(await textos(festa.locator('.campanhas.compacta .campanha-nome')), ['Lançamento Domingo']);
      assert.equal((await festa.locator('.campanha-mais').textContent()).trim(), '+2');
      assert.equal(await festa.locator('.campanha-mais').getAttribute('title'), 'AESP Verão · Chamadas de elenco');
      await p.waitForTimeout(600);
      await capturar(p, `41-campanha-${nome}-card-aberto`);
      // tirar: a vaga fecha e a caixinha de desfazer abre; "Desfazer" liga de novo
      // a vaga que fecha dura 220 ms: um observador anota se ela apareceu, sem depender de pegar o instante
      await p.evaluate(() => {
        window.__fechou = false;
        const o = new MutationObserver(() => {
          if ([...document.querySelectorAll('.campanhas-do-card .vaga-x.saindo .campanha')].some((e) => e.textContent.includes('AESP Verão'))) (window.__fechou = true), o.disconnect();
        });
        o.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
      });
      await painel.getByRole('button', { name: 'Tirar da campanha AESP Verão' }).click();
      await p.waitForFunction(() => window.__fechou === true);
      await painel.locator('.campanhas-do-card .campanha', { hasText: 'AESP Verão' }).waitFor({ state: 'detached' });
      await p.locator('.desfazer', { hasText: 'Tirou da campanha AESP Verão' }).waitFor();
      await festa.locator('.campanha-mais', { hasText: '+1' }).waitFor();
      await capturar(p, `42-campanha-${nome}-tirou`);
      await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
      await painel.locator('.campanhas-do-card .campanha', { hasText: 'AESP Verão' }).waitFor();
      await festa.locator('.campanha-mais', { hasText: '+2' }).waitFor();
      // ligar uma que já existe, pela busca (sem acento), na Novela
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
      const novela = cardDe(p, 'Novela Sinfonia');
      await novela.locator('.prod-atracao').click();
      await painel.locator('.pa-arte').first().waitFor();
      await painel.getByRole('button', { name: 'Ligar a uma campanha' }).click();
      await painel.getByRole('textbox', { name: 'Buscar campanha' }).fill('aesp verao');
      await painel.getByRole('option', { name: 'AESP Verão' }).click();
      await novela.locator('.campanhas.compacta .campanha', { hasText: 'AESP Verão' }).waitFor();
      assert.equal(await novela.locator('.campanha-mais').count(), 0, 'com uma campanha, sem "+N"');
      // a linha do tempo diz quem ligou e quem tirou
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
      await festa.locator('.prod-atracao').click();
      await painel.locator('.pa-arte').first().waitFor();
      await abrirOTempo(painel);
      const frases = await frasesDoTempo(painel);
      for (const f of ['Lia Moraes ligou à campanha Lançamento Domingo', 'Lia Moraes tirou da campanha AESP Verão', 'Lia Moraes ligou à campanha AESP Verão']) assert.ok(frases.includes(f), `a linha do tempo diz "${f}" (${frases.join(' · ')})`);
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
      // depois de recarregar, continua
      await p.reload();
      await festa.locator('.campanha-mais', { hasText: '+2' }).waitFor();
    } else {
      await festa.locator('.campanhas.compacta .campanha').first().waitFor();
      await festa.locator('.prod-atracao').click();
      await painel.locator('.campanhas-do-card .campanha').first().waitFor();
      await p.waitForTimeout(600);
      await capturar(p, `41-campanha-${nome}-card-aberto`);
      await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
      await painel.waitFor({ state: 'detached' });
    }
    // sem "unha": nada de faixa na borda esquerda
    const unha = await p.locator('.campanha').first().evaluate((e) => { const c = getComputedStyle(e); return { borda: parseFloat(c.borderLeftWidth), sombra: c.boxShadow }; });
    assert.ok(unha.borda === 0 && !/inset/.test(unha.sombra), `a etiqueta não tem unha (${JSON.stringify(unha)})`);
    await semRolagemDeLado(p, `campanhas ${nome}`);
    await capturar(p, `43-campanha-${nome}-producoes`);
    assert.deepEqual(semAsLeituras(chamadasAoTrello), [], 'as campanhas não vão ao Trello');
    assert.deepEqual(aoTrello, [], 'nem o navegador pede ao Trello');
    assert.deepEqual(erros, [], `${nome}: sem erros na página`);
    await ctx.close();
  }
  // no celular: a etiqueta no card e no card aberto (a tela toda), sem rolar para o lado
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    const festa = cardDe(p, 'Festa na Praça');
    await festa.locator('.campanhas.compacta .campanha').waitFor();
    await semRolagemDeLado(p, `campanhas no celular ${nome}`);
    await festa.scrollIntoViewIfNeeded();
    await capturar(p, `44-campanha-celular-${nome}`);
    await festa.locator('.prod-atracao').tap();
    const painel = p.getByRole('dialog');
    await painel.locator('.campanhas-do-card .campanha').first().waitFor();
    await p.waitForTimeout(500);
    await semRolagemDeLado(p, `card aberto no celular ${nome}`);
    await capturar(p, `45-campanha-celular-${nome}-card-aberto`);
    assert.deepEqual(erros, [], `celular ${nome}: sem erros na página`);
    await ctx.close();
  }
  // quem não tem o papel (o Rui: sem designer, sem redator, sem coordenação) vê as etiquetas, mas não liga nem tira.
  // Desde os papéis (#203), quem chega no e2e é Designer (que liga campanhas): o Rui passa a Convidado com o OK aqui
  // (entra uma vez antes, para ter a linha dele)
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: RUI });
  await p.locator('.prod-bloco').first().waitFor();
  const papelDoRui = db.prepare('SELECT papel, ok_por, ok_em FROM usuarios WHERE email = ?').get(RUI);
  db.prepare("UPDATE usuarios SET papel = 'convidado', ok_por = 'e2e', ok_em = ? WHERE email = ?").run(new Date().toISOString(), RUI);
  await p.reload();
  const festa = cardDe(p, 'Festa na Praça');
  await festa.locator('.campanhas.compacta .campanha').waitFor();
  await festa.locator('.prod-atracao').click();
  const painel = p.getByRole('dialog');
  await painel.locator('.campanhas-do-card .campanha').first().waitFor();
  await painel.locator('.pa-arte').first().waitFor();
  assert.equal(await painel.getByRole('button', { name: 'Ligar a uma campanha' }).count(), 0, 'quem não tem o papel não liga');
  assert.equal(await painel.getByRole('button', { name: /^Tirar da campanha/ }).count(), 0, 'nem tira');
  await painel.getByRole('button', { name: 'Fechar a Produção' }).click();
  await painel.waitFor({ state: 'detached' });
  // #181: a busca acha pelo nome da campanha, sem caixa nem acento (qualquer pessoa busca)
  const lupa = p.getByRole('searchbox', { name: 'Buscar nas produções' });
  for (const termo of ['chamadas de ELENCO', 'lancamento domingo']) {
    await lupa.fill(termo);
    await p.locator('.prod-na-busca .prod-busca-topo', { hasText: termo }).waitFor();
    await cardDe(p, 'Festa na Praça').waitFor();
    // #350: na visualização escolhida, só os cards que batem
    await p.waitForFunction(() => [...document.querySelectorAll('.prod-blocos .prod-card .prod-claquete')].every((e) => e.textContent.startsWith('Festa na Praça')));
  }
  await capturar(p, '46-campanha-busca');
  await lupa.press('Escape');
  await p.locator('.prod-na-busca').waitFor({ state: 'detached' });
  assert.deepEqual(erros, [], 'sem erros na página');
  await ctx.close();
  db.prepare('UPDATE usuarios SET papel = ?, ok_por = ?, ok_em = ? WHERE email = ?').run(papelDoRui.papel, papelDoRui.ok_por, papelDoRui.ok_em, RUI);
  console.log('ok: as campanhas (#178) e a busca pelo nome da campanha (#181)');
}

/* ---------- #179: o filtro por campanha ---------- */
/** Ligar o filtro pelo botão "Campanha" (a busca das campanhas, sem acento) e pela etiqueta do card; as praças de
    sempre com só as Produções da campanha, as contagens acompanhando; o nome ao lado do título; tirar pelo × e pelo Esc;
    lembrado por pessoa (depois de recarregar continua; a outra pessoa não filtra). No computador e no celular, claro e
    escuro, e o vídeo do filtro entrando e saindo. Nada vai ao Trello. */
async function oFiltroDaCampanha(navegador, url, chamadasAoTrello, db, api) {
  const como = (email) => (caminho, corpo, metodo = 'POST') => fetch(`${api}${caminho}`, { method: metodo, headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const lia = como(LIA);
  // um palco arrumado: a Festa, o Show e a Cozinha na Entrada do SP, a Novela na Produzindo da G5; nada recolhido
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo' WHERE claquete LIKE 'Novela Sinfonia%'").run();
  db.prepare('DELETE FROM campanhas_producoes').run();
  db.prepare('DELETE FROM campanhas').run();
  for (const quem of [LIA, CHEFE]) await como(quem)('/eu/preferencias', { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.campanha': null }, 'PUT');
  const idDe = (inicio) => db.prepare('SELECT id FROM producoes WHERE claquete LIKE ?').get(`${inicio}%`).id;
  const ligar = async (claquete, nome) => assert.equal((await lia('/producoes/campanha', { producao: idDe(claquete), nova: nome })).status, 200, `ligar ${claquete} a ${nome}`);
  await ligar('Festa na Praça', 'Lançamento Domingo');
  await ligar('Novela Sinfonia', 'Lançamento Domingo');
  await ligar('Show da Noite', 'AESP Verão');
  const pracasDe = (p) => p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  const todas = async (p) => Object.fromEntries(await Promise.all(['SP', 'G5'].map(async (pr) => [pr, await Promise.all(['entrada', 'produzindo', 'entregue'].map((k) => claquetes(p, pr, k)))])));
  const filtroNoTopo = (p) => p.locator('.prod-cabeca .prod-filtro .campanha');
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    await cardDe(p, 'Festa na Praça').waitFor();
    chamadasAoTrello.splice(0);
    const pracas = await pracasDe(p);
    const antes = await todas(p);
    const contasAntes = await contas(p, 'SP');
    assert.equal(await filtroNoTopo(p).count(), 0, 'sem filtro, sem etiqueta no topo');
    // escolher pelo botão "Campanha": a busca das campanhas, sem acento
    await p.getByRole('button', { name: 'Campanha', exact: true }).click();
    await p.getByRole('textbox', { name: 'Buscar campanha' }).fill('lancamento');
    assert.deepEqual(await textos(p.locator('.prod-menu-campanha [role="option"]')), ['Lançamento Domingo'], 'a busca acha sem acento');
    await capturar(p, `46-filtro-${nome}-escolher`);
    await p.getByRole('option', { name: 'Lançamento Domingo' }).click();
    await filtroNoTopo(p).filter({ hasText: 'Lançamento Domingo' }).waitFor();
    await cardDe(p, 'Show da Noite').waitFor({ state: 'detached' });
    // as praças de sempre, só com as Produções da campanha, e as contagens acompanham
    // (#419: os Filmes, abertos com as praças, não têm Produção da campanha: como toda praça vazia, vão para a pilha, #284)
    assert.deepEqual(await pracasDe(p), pracas.filter((x) => x !== 'FILMES'), 'as praças com Produção da campanha continuam as mesmas');
    const so = await todas(p);
    assert.deepEqual(so.SP, [[antes.SP[0].find((c) => c.startsWith('Festa na Praça'))], [], []], `no SP, só a Festa (${JSON.stringify(so.SP)})`);
    assert.deepEqual(so.G5, [[], [antes.G5[1].find((c) => c.startsWith('Novela Sinfonia'))], []], `na G5, só a Novela (${JSON.stringify(so.G5)})`);
    assert.deepEqual(await contas(p, 'SP'), [1, 0, 0], 'as contagens do SP acompanham');
    assert.deepEqual(await contas(p, 'G5'), [0, 1, 0], 'as da G5 também');
    assert.ok(contasAntes[0] > 1, 'antes, o SP tinha mais na Entrada');
    assert.equal(await p.locator('.prod-cabeca .prod-filtro-so').textContent(), 'só');
    // sem "unha" na etiqueta do topo
    const unha = await filtroNoTopo(p).evaluate((e) => { const c = getComputedStyle(e); return { borda: parseFloat(c.borderLeftWidth), sombra: c.boxShadow }; });
    assert.ok(unha.borda === 0 && !/inset/.test(unha.sombra), `a etiqueta do filtro não tem unha (${JSON.stringify(unha)})`);
    await p.waitForTimeout(500);
    await semRolagemDeLado(p, `filtro ${nome}`);
    await capturar(p, `47-filtro-${nome}-ligado`);
    if (tema === 'light') {
      // lembrado por pessoa: depois de recarregar continua; a outra pessoa vê tudo
      await p.reload();
      await filtroNoTopo(p).filter({ hasText: 'Lançamento Domingo' }).waitFor();
      await cardDe(p, 'Festa na Praça').waitFor();
      assert.equal(await cardDe(p, 'Show da Noite').count(), 0, 'depois de recarregar, continua filtrado');
      const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: CHEFE });
      await cardDe(outra.p, 'Show da Noite').waitFor();
      assert.equal(await filtroNoTopo(outra.p).count(), 0, 'a outra pessoa não filtra');
      await outra.ctx.close();
      // o Esc tira o filtro: tudo volta, com as contagens
      await p.locator('.prod-titulo h1').click();
      await p.keyboard.press('Escape');
      await cardDe(p, 'Show da Noite').waitFor();
      await filtroNoTopo(p).waitFor({ state: 'detached' });
      assert.deepEqual(await todas(p), antes, 'sem o filtro, as praças completas');
      assert.deepEqual(await contas(p, 'SP'), contasAntes, 'e as contagens de antes');
      // #171: o clique na etiqueta do card abre a página da campanha, como em todas as telas: não filtra nem abre a
      // Produção; o filtro é o botão "Campanha" do topo
      const id = db.prepare("SELECT id FROM campanhas WHERE nome = 'AESP Verão'").get().id;
      await cardDe(p, 'Show da Noite').getByRole('button', { name: 'Abrir a campanha AESP Verão' }).click();
      await p.waitForFunction((x) => location.hash.endsWith(`/${encodeURIComponent(x)}`), id);
      assert.equal(await p.getByRole('dialog').count(), 0, 'o clique na etiqueta não abre a Produção');
      await p.goBack();
      await cardDe(p, 'Festa na Praça').waitFor();
      assert.equal(await filtroNoTopo(p).count(), 0, 'a etiqueta não filtra');
      await p.getByRole('button', { name: 'Campanha', exact: true }).click();
      await p.getByRole('textbox', { name: 'Buscar campanha' }).fill('aesp');
      await p.getByRole('option', { name: 'AESP Verão' }).click();
      await filtroNoTopo(p).filter({ hasText: 'AESP Verão' }).waitFor();
      await cardDe(p, 'Festa na Praça').waitFor({ state: 'detached' });
      assert.deepEqual(await contas(p, 'SP'), [1, 0, 0], 'só o Show no SP');
      // o × tira o filtro, e tirado fica lembrado
      await p.getByRole('button', { name: 'Tirar o filtro da campanha AESP Verão (Esc)' }).click();
      await cardDe(p, 'Festa na Praça').waitFor();
      await filtroNoTopo(p).waitFor({ state: 'detached' });
      await p.waitForFunction(async () => (await (await fetch('/api/eu')).json()).preferencias['producoes.campanha'] === null);
      await p.reload();
      await cardDe(p, 'Show da Noite').waitFor();
      assert.equal(await filtroNoTopo(p).count(), 0, 'tirado, fica tirado');
      // a campanha renomeada no servidor: o topo diz o nome das etiquetas, não o lembrado
      await lia('/eu/preferencias', { 'producoes.campanha': { id: db.prepare("SELECT id FROM campanhas WHERE nome = 'AESP Verão'").get().id, nome: 'Nome Velho' } }, 'PUT');
      await p.reload();
      await filtroNoTopo(p).filter({ hasText: 'AESP Verão' }).waitFor();
      await p.getByRole('button', { name: /^Tirar o filtro/ }).click();
      await filtroNoTopo(p).waitFor({ state: 'detached' });
      // a campanha apagada não filtra mais
      await lia('/eu/preferencias', { 'producoes.campanha': { id: 'cp-apagada-e2e', nome: 'Apagada' } }, 'PUT');
      await p.reload();
      await cardDe(p, 'Show da Noite').waitFor();
      await p.waitForFunction(() => !document.querySelector('.prod-cabeca .prod-filtro .campanha'));
      await p.waitForFunction(async () => (await (await fetch('/api/eu')).json()).preferencias['producoes.campanha'] === null);
    } else {
      await p.getByRole('button', { name: /^Tirar o filtro/ }).click();
      await filtroNoTopo(p).waitFor({ state: 'detached' });
    }
    assert.deepEqual(semAsLeituras(chamadasAoTrello), [], 'o filtro não vai ao Trello');
    assert.deepEqual(aoTrello, [], 'nem o navegador pede ao Trello');
    assert.deepEqual(erros, [], `${nome}: sem erros na página`);
    await ctx.close();
  }
  // no celular: o botão no tamanho do dedo, o nome no topo, sem rolar para o lado
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    const { ctx, p, erros } = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(p, 'Festa na Praça').waitFor();
    const botao = p.getByRole('button', { name: 'Filtrar por uma campanha' });
    const caixa = await botao.boundingBox();
    assert.ok(caixa.width >= DEDO && caixa.height >= DEDO, `o botão no tamanho do dedo (${caixa.width}×${caixa.height})`);
    await botao.tap();
    await p.getByRole('option', { name: 'Lançamento Domingo' }).tap();
    await filtroNoTopo(p).filter({ hasText: 'Lançamento Domingo' }).waitFor();
    await cardDe(p, 'Show da Noite').waitFor({ state: 'detached' });
    await p.waitForTimeout(500);
    await semRolagemDeLado(p, `filtro no celular ${nome}`);
    await capturar(p, `48-filtro-celular-${nome}`);
    await p.getByRole('button', { name: /^Tirar o filtro/ }).tap();
    await cardDe(p, 'Show da Noite').waitFor();
    assert.deepEqual(erros, [], `celular ${nome}: sem erros na página`);
    await ctx.close();
  }
  await filmarOFiltro(navegador, url, api);
  console.log('ok: o filtro por campanha (#179)');
}

/** O vídeo do filtro por campanha (#179), com VIDEO=pasta: escolher pelo botão (os de fora esmaecem, os que ficam
    deslizam, as contagens pulam), tirar pelo Esc (os que voltam chegam em cascata), filtrar pela etiqueta do card e
    tirar pelo ×; e o mesmo com prefers-reduced-motion (só esmaecer). */
async function filmarOFiltro(navegador, url, api) {
  if (!VIDEO) return;
  mkdirSync(VIDEO, { recursive: true });
  const { renameSync } = require('node:fs');
  for (const [nome, movimento] of [['filtro', 'no-preference'], ['filtro-reduzido', 'reduce']]) {
    await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.campanha': null }) });
    const ctx = await navegador.newContext({ extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA }, viewport: { width: COMPUTADOR, height: 860 }, recordVideo: { dir: VIDEO, size: { width: COMPUTADOR, height: 860 } }, reducedMotion: movimento, colorScheme: 'light' });
    await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url }]);
    await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
    await ctx.route((u) => u.pathname === '/api/eu/tour', (r) => r.fulfill({ json: { ok: true } }));
    const p = await ctx.newPage();
    await p.goto(`${url}#/designer/producoes`);
    await cardDe(p, 'Festa na Praça').waitFor();
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: 'Campanha', exact: true }).click();
    await p.waitForTimeout(500);
    await p.getByRole('textbox', { name: 'Buscar campanha' }).pressSequentially('lanç', { delay: 90 });
    await p.waitForTimeout(400);
    await p.getByRole('option', { name: 'Lançamento Domingo' }).click();
    await p.waitForTimeout(1500);
    await p.locator('.prod-titulo h1').click();
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1500);
    await p.getByRole('button', { name: 'Campanha', exact: true }).click();
    await p.getByRole('textbox', { name: 'Buscar campanha' }).pressSequentially('aesp', { delay: 90 });
    await p.getByRole('option', { name: 'AESP Verão' }).click();
    await p.waitForTimeout(1500);
    await p.getByRole('button', { name: /^Tirar o filtro/ }).click();
    await p.waitForTimeout(1500);
    const video = p.video();
    await ctx.close();
    renameSync(await video.path(), join(VIDEO, `producoes-${nome}.webm`));
  }
  console.log(`ok: o vídeo do filtro em ${VIDEO}`);
}

/**
 * #217: os filmes sem designer e os VTs nos blocos deles, no fim, como uma praça a mais (as mesmas colunas, a mesma
 * grade; o card num bloco só), e os filtros "sem designer" e "meus cards" na ponta da linha do título: valem na tela
 * inteira, juntos (os de um ou de outro), e ficam lembrados por pessoa. Os cards que saem e voltam fecham e abrem a vaga;
 * com o movimento reduzido, nada anima. No computador (1920 px) e no celular, claro e escuro.
 */
/**
 * #285: o filtro das prioridades nas Produções, a mesma pílula e o mesmo comportamento da Agenda da fila: "prioridades N"
 * na ponta da linha do título, depois de "sem designer" e "meus cards" (a `PilulaDeFiltro`); ligado, só os cards de
 * prioridade, de estalo (nenhuma vaga fechando nem card deslizando); vale junto com os outros filtros (o número conta o
 * que eles deixaram); sem prioridade à vista, o número vai a zero e continua ligado, com o aviso (#317); não fica lembrado. No celular, no
 * tamanho do dedo e sem rolar para o lado.
 */
async function oFiltroDasPrioridades(navegador, url, db, api) {
  // o palco: só a Festa com a prioridade ALTA, sem ajuste à mão; nenhuma da Lia
  db.prepare('UPDATE producoes SET prioridade = NULL, prioridade_a_mao = NULL').run();
  db.prepare("UPDATE producoes SET prioridade = 'ALTA' WHERE claquete LIKE 'Festa na Praça%'").run();
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%'").run();
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false } };
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  const prio = (p) => pilula(p, 'prioridades');
  const numero = async (p) => (await prio(p).locator('b').textContent()).trim();
  const aVista = (p) => p.evaluate(() => [...document.querySelectorAll('.prod-bloco:not(.recolhido) .vaga-y:not(.saindo) .prod-card .prod-claquete-texto')].map((e) => e.textContent.replace(/\s+/g, ' ').trim().replace(/ \d.*$/, '')));
  // a cada quadro, durante a troca: as vagas no meio do caminho e os cards em movimento (devem ficar em zero)
  const vigiar = (p) =>
    p.evaluate(() => {
      window.__trocas = [];
      const f = () => {
        window.__trocas.push(document.querySelectorAll('.prod-cards > .vaga-y.saindo, .prod-cards > .vaga-y.entrando').length + [...document.querySelectorAll('.prod-card')].filter((c) => c.getAnimations().length).length);
        if (window.__trocas.length < 40) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
  const deEstalo = async (p) => {
    await p.waitForFunction(() => window.__trocas.length >= 40);
    return (await p.evaluate(() => window.__trocas)).every((n) => n === 0);
  };
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await cardDe(p, 'Festa na Praça').waitFor();
    await quieta(p);
    const lembrou = [];
    p.on('request', (r) => r.method() === 'PUT' && new URL(r.url()).pathname === '/api/eu/preferencias' && lembrou.push(r.postData() ?? ''));
    // a mesma pílula de "sem designer" e "meus cards", depois delas, desligada
    await prio(p).waitFor();
    assert.equal(await numero(p), '1');
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'false');
    assert.deepEqual(await p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.firstChild.textContent.trim())), ['sem designer', 'meus cards', 'prioridades'], 'na ponta, depois de "sem designer" e "meus cards"');
    // ligar: só a de prioridade, de estalo
    const antes = await aVista(p);
    assert.ok(antes.length > 1 && antes.includes('Festa na Praça'), `abre com todos (${antes})`);
    await vigiar(p);
    await prio(p).click();
    assert.ok(await deEstalo(p), 'ligar troca os cards de estalo: nenhuma vaga fechando nem card deslizando');
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'true');
    assert.equal(await prio(p).locator('svg').count(), 0, 'sem risco');
    assert.deepEqual(await aVista(p), ['Festa na Praça'], 'ligado, só a de prioridade');
    assert.deepEqual(await contas(p, 'SP'), [1, 0, 0], 'as contagens acompanham');
    await capturar(p, `60-producoes-prioridades-${nome}`);
    // desligar: tudo volta, de estalo
    await vigiar(p);
    await prio(p).click();
    assert.ok(await deEstalo(p), 'desligar traz os cards de estalo');
    const depois = await aVista(p);
    assert.deepEqual([...depois].sort(), [...antes].sort(), `tudo volta (${antes} → ${depois})`);
    // junto com "sem designer": a Festa continua (sem designer); com "meus cards" só, nenhuma prioridade da Lia
    await prio(p).click();
    await pilula(p, 'sem designer').click();
    await quieta(p);
    assert.equal(await numero(p), '1');
    assert.deepEqual(await aVista(p), ['Festa na Praça']);
    await pilula(p, 'sem designer').click();
    await pilula(p, 'meus cards').click();
    await p.waitForFunction(() => [...document.querySelectorAll('.prod-filtros .cfg-filtro')].find((b) => /prioridades/.test(b.textContent))?.querySelector('b')?.textContent === '0');
    // #317: sem prioridade à vista, o número vai a zero e o filtro continua ligado, com o aviso dos filtros
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'true', 'sem prioridade à vista, continua ligado');
    await p.locator('.nada-no-filtro', { hasText: 'nenhuma prioridade sua' }).waitFor();
    await pilula(p, 'meus cards').click();
    await p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    await quieta(p);
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'true', 'continua ligado');
    assert.deepEqual(await aVista(p), ['Festa na Praça'], 'sem o "meus cards", a de prioridade de novo');
    await prio(p).click();
    await quieta(p);
    // não fica lembrado: ligado e recarregado, volta desligado
    await prio(p).click();
    await p.reload();
    await prio(p).waitFor();
    assert.equal(await prio(p).getAttribute('aria-pressed'), 'false', 'recarregado, volta desligado');
    assert.ok(lembrou.every((d) => !/prioridade/.test(d)), 'o filtro das prioridades não vai para as preferências');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // no celular: no tamanho do dedo, sem rolar para o lado
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(cel.p, 'Festa na Praça').waitFor();
    await prio(cel.p).waitFor();
    assert.ok((await prio(cel.p).boundingBox()).height >= DEDO, 'no celular, a pílula com 44px');
    await prio(cel.p).click();
    await quieta(cel.p);
    assert.deepEqual(await aVista(cel.p), ['Festa na Praça']);
    await semRolagemDeLado(cel.p, `celular ${nome}, com o filtro das prioridades`);
    await capturar(cel.p, `61-producoes-celular-prioridades-${nome}`);
    assert.deepEqual(cel.erros, []);
    await cel.ctx.close();
  }
  assert.equal((await preferir(limpo)).status, 200);
  console.log('ok: #285, o filtro das prioridades nas Produções (a pílula da Fila: liga e desliga de estalo, com os outros filtros, continua ligado sem prioridade, não fica lembrado), no computador e no celular');
}

async function filmesEVtsEFiltros(navegador, url, db, api) {
  const agoraIso = new Date().toISOString();
  // dois VTs: o do Rio, com dois designers (um é a Lia), e o da G5, sem designer
  const vt = db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)");
  vt.run('e2e-vt-rio', `RIO VT Convenção ${dm(5)}`, 'RJ', 'produzindo', JSON.stringify(['Dora Lima', 'Lia Moraes']), agoraIso, agoraIso);
  vt.run('e2e-vt-g5', `VT Upfront ${dm(6)}`, 'G5', 'entrada', '[]', agoraIso, agoraIso);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']));
  db.prepare('DELETE FROM campanhas_producoes').run();
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false } };
  assert.equal((await preferir(limpo)).status, 200);
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  const ligado = async (p, nome) => (await pilula(p, nome).getAttribute('aria-pressed')) === 'true';
  const numero = async (p, nome) => Number(await pilula(p, nome).locator('b').textContent());
  const guardou = (p) => p.waitForResponse((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.request().method() === 'PUT' && r.ok());
  const abrirOsBlocos = async (p) => {
    await abrirAsPracas(p, ['FILMES', 'VTS']);
    await quieta(p);
  };
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema });
    await cardDe(p, 'Festa na Praça').waitFor();
    // #419: os Filmes e os VTs abrem junto com as praças, sem esperar sobrar lugar; abertos, os mesmos cabeçalhos,
    // colunas e contagens das praças
    assert.deepEqual((await p.locator('.prod-bloco[data-sem-opcao]').evaluateAll((bs) => bs.map((b) => [b.dataset.praca, b.classList.contains('recolhido')]))).sort(), [['FILMES', false], ['VTS', false]]);
    assert.deepEqual(await p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['G5', 'FILMES', 'VTS', 'SP'], 'lado a lado com as praças, na ordem da Configuração');
    assert.deepEqual(await contas(p, 'FILMES'), [1, 0, 0]);
    assert.deepEqual(await contas(p, 'VTS'), [1, 1, 0]);
    await abrirOsBlocos(p);
    assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="FILMES"] .prod-bloco-topo').locator('.prod-sigla, .prod-nome, .prod-total')), ['Filmes', '1 produção']);
    assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="VTS"] .prod-bloco-topo').locator('.prod-sigla, .prod-nome, .prod-total')), ['VTs', '2 produções']);
    assert.deepEqual(await textos(p.locator('.prod-bloco[data-praca="VTS"] .prod-coluna-nome')), ['Entrada', 'Produzindo', 'Entregue']);
    assert.deepEqual(await claquetes(p, 'FILMES', 'entrada'), [`Filme da Tarde ${dm(4)}`]);
    assert.deepEqual(await claquetes(p, 'VTS', 'entrada'), [`VT Upfront ${dm(6)}`]);
    assert.deepEqual(await claquetes(p, 'VTS', 'produzindo'), [`RIO VT Convenção ${dm(5)}`]);
    // o card num bloco só: nem o filme nem os VTs se repetem na praça
    for (const c of ['Filme da Tarde', 'VT Upfront', 'RIO VT Convenção']) assert.equal(await cardDe(p, c).count(), 1, `${c} uma vez só`);
    // a mesma grade das praças: com espaço, os cards de uma coluna lado a lado; nada passa da borda; nada de unha
    assert.deepEqual(await passamDaBorda(p), [], 'nos blocos novos, nada passa da borda do card');
    assert.ok(await p.locator('.prod-bloco[data-sem-opcao], .prod-bloco[data-sem-opcao] .prod-card').evaluateAll((es) => es.every((e) => parseFloat(getComputedStyle(e).borderLeftWidth) <= 1 && ![...getComputedStyle(e).boxShadow.matchAll(/(-?[\d.]+)px -?[\d.]+px[^,]*inset|inset[^,]*?(-?[\d.]+)px/g)].some((m) => Math.abs(parseFloat(m[1] ?? m[2])) > 1))), 'nada de unha (a borda esquerda grossa ou a sombra de dentro para o lado)');
    await capturar(p, `50-producoes-filmes-e-vts-${nome}`);

    // os filtros: na ponta da linha do título, ao lado do da campanha, com o número de cada um
    assert.ok(await p.locator('.prod-ferramentas > .prod-filtros + .prod-escolher-campanha').count(), 'os filtros ao lado do da campanha');
    assert.deepEqual([await ligado(p, 'sem designer'), await ligado(p, 'meus cards')], [false, false]);
    // sem designer: a Festa, o Show, a Cozinha, o filme e o VT Upfront; meus: o VT do Rio (com a Dora e a Lia)
    assert.deepEqual([await numero(p, 'sem designer'), await numero(p, 'meus cards')], [5, 1]);

    // "meus cards": a Produção com dois designers aparece para a Lia; o resto fecha a vaga
    let gravou = guardou(p);
    if (tema === 'light') {
      // #261, as vagas: o card que sai com o filtro fecha o espaço aos poucos (o VT Upfront, na Entrada dos VTs, o bloco
      // que segue aberto: #266, com "meus cards" ficam abertas só as praças com card da Lia), e o vizinho não pula
      await p.evaluate(() => {
        const vt = [...document.querySelectorAll('.prod-card')].find((c) => /VT Upfront/.test(c.textContent));
        vt.setAttribute('data-medir', 'sai');
      });
      const medida = await movimentoDaVaga(p, {
        item: '[data-medir="sai"]',
        vizinho: '.prod-bloco[data-praca="VTS"] .prod-bloco-topo',
        acao: () => pilula(p, 'meus cards').click(),
        ms: 200,
        filmar: GRAVACOES ? join(GRAVACOES, 'producoes-filtro') : '',
      });
      assert.deepEqual(vagaSemSalto(medida), [], '#261, o filtro das Produções');
    } else await pilula(p, 'meus cards').click();
    assert.deepEqual(JSON.parse((await gravou).request().postData()), { 'producoes.filtros': { semDesigner: false, meus: true } });
    await p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    assert.equal(await ligado(p, 'meus cards'), true);
    assert.deepEqual(await p.locator('.prod-bloco:not(.recolhido) .prod-card').evaluateAll((cs) => cs.map((c) => c.closest('.prod-bloco').dataset.praca)), ['VTS']);
    assert.deepEqual(await claquetes(p, 'VTS', 'produzindo'), [`RIO VT Convenção ${dm(5)}`]);
    // #266: com "meus cards", o SP (sem card da Lia) fecha; a contagem do recolhido acompanha
    assert.deepEqual(await contasRecolhido(p, 'SP'), [0, 0, 0], 'as contagens acompanham');
    await quieta(p);
    await capturar(p, `51-producoes-meus-cards-${nome}`);

    // os dois juntos: os de um ou de outro; os que voltam abrem a vaga
    gravou = guardou(p);
    await pilula(p, 'sem designer').click();
    if (tema === 'light') await p.waitForFunction(() => document.querySelectorAll('.prod-cards > .vaga-y.entrando').length > 0);
    assert.deepEqual(JSON.parse((await gravou).request().postData()), { 'producoes.filtros': { semDesigner: true, meus: true } });
    await quieta(p);
    // (#266: com os dois, abrem as praças que têm card de um ou de outro)
    assert.deepEqual(await contas(p, 'SP'), [3, 0, 0]);
    assert.deepEqual(await contas(p, 'VTS'), [1, 1, 0]);
    assert.deepEqual(await contas(p, 'FILMES'), [1, 0, 0]);

    // só "sem designer": a Novela (da Dora e do Enzo) e o VT do Rio saem
    await pilula(p, 'meus cards').click();
    await p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    assert.deepEqual(await contas(p, 'VTS'), [1, 0, 0]);
    assert.equal(await cardDe(p, 'Novela Sinfonia').count(), 0);
    await quieta(p);
    await capturar(p, `52-producoes-sem-designer-${nome}`);
    assert.equal(await p.locator('.prod-recusa').count(), 0);

    // lembrado por pessoa: recarregada, a tela volta com o filtro
    await p.reload();
    await p.locator('.prod-bloco').first().waitFor();
    await pilula(p, 'sem designer').waitFor();
    assert.deepEqual([await ligado(p, 'sem designer'), await ligado(p, 'meus cards')], [true, false]);
    assert.equal(await cardDe(p, 'Novela Sinfonia').count(), 0, 'depois de recarregar, o filtro continua');
    // a outra pessoa (sem designer ligado) não tem "meus cards" e vê tudo
    const outra = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema }, '#/designer/producoes', { email: RUI });
    await cardDe(outra.p, 'Novela Sinfonia').waitFor();
    assert.equal(await pilula(outra.p, 'meus cards').count(), 0, 'sem o designer ligado, sem "meus cards"');
    assert.equal(await ligado(outra.p, 'sem designer'), false);
    await outra.ctx.close();
    // desliga (a G5 ficou fechada quando a Lia abriu os blocos novos: o VT do Rio, no bloco aberto, volta)
    await pilula(p, 'sem designer').click();
    await coluna(p, 'VTS', 'produzindo').locator('.prod-card', { hasText: 'RIO VT Convenção' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual(aoTrello, [], 'nenhum pedido ao Trello pelo navegador');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // #282: o filme pego fica no bloco dos Filmes (o Produzir não o leva para a praça): desliza para a Produzindo de lá; de
  // volta à Entrada, volta na mesma Entrada
  assert.equal((await preferir(limpo)).status, 200);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'light' });
    await cardDe(p, 'Festa na Praça').waitFor();
    await abrirAsPracas(p, ['FILMES']);
    await quieta(p);
    await gravarMovimento(p);
    await mudarNoCard(p, cardDe(p, 'Filme da Tarde'));
    await coluna(p, 'FILMES', 'produzindo').locator('.prod-card', { hasText: 'Filme da Tarde' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual(await contas(p, 'FILMES'), [0, 1, 0], 'pego, o filme fica no bloco dos Filmes, em Produzindo');
    assert.equal(await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Filme da Tarde' }).count(), 0, 'e não vai para a praça');
    assert.ok((await movimento(p)).some((m) => m.startsWith('deslize card Filme da Tarde')), 'e desliza para a Produzindo, sem fechar a vaga');
    await mudarNoCard(p, cardDe(p, 'Filme da Tarde'), 'entrada');
    await coluna(p, 'FILMES', 'entrada').locator('.prod-card', { hasText: 'Filme da Tarde' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // com o movimento reduzido, nada anima: o filtro troca os cards de estalo
  assert.equal((await preferir(limpo)).status, 200);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, reducedMotion: 'reduce' });
    await cardDe(p, 'Festa na Praça').waitFor();
    await quieta(p);
    await p.evaluate(() => {
      window.__animadas = [];
      document.addEventListener('animationstart', (e) => e.target.closest?.('.prod-cards') && window.__animadas.push(e.animationName), true);
    });
    await pilula(p, 'sem designer').click();
    await p.waitForFunction(() => !document.querySelector('.prod-cards .prod-card[data-producao]') || document.querySelectorAll('.prod-cards .prod-card').length < 6);
    await p.waitForTimeout(400);
    const vagas = await p.evaluate(() => [...document.querySelectorAll('.prod-cards > .vaga-y.saindo')].map((v) => getComputedStyle(v).display));
    assert.ok(vagas.every((d) => d === 'none'), `com o movimento reduzido, quem sai some de estalo (${vagas})`);
    assert.deepEqual(await p.evaluate(() => window.__animadas), [], 'com o movimento reduzido, nada anima nos cards');
    await pilula(p, 'sem designer').click();
    await cardDe(p, 'Novela Sinfonia').waitFor();
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // no celular: as pílulas no tamanho do dedo, sem rolar para o lado; os blocos um embaixo do outro, os novos no fim
  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    // (cada volta do zero: o filtro que a volta de antes desligou não pode chegar ligado)
    assert.equal((await preferir(limpo)).status, 200);
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema });
    await cardDe(cel.p, 'Festa na Praça').waitFor();
    const alturas = await cel.p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
    assert.ok(alturas.length === 3 && alturas.every((h) => h >= DEDO), `no celular, as pílulas com 44px (${alturas})`);
    await semRolagemDeLado(cel.p, `celular ${nome}, com os filtros`);
    // (#284: as recolhidas na pilha, em cima; as com Produção abertas, até três, os VTs por último)
    assert.deepEqual(await cel.p.locator('.prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['RJ', 'INTER', 'VTS', 'G5', 'FILMES', 'SP']);
    await capturar(cel.p, `53-producoes-celular-filtros-${nome}`);
    await pilula(cel.p, 'meus cards').click();
    await cel.p.waitForFunction(() => !document.querySelector('.prod-cards > .vaga-y.saindo'));
    await semRolagemDeLado(cel.p, `celular ${nome}, com "meus cards"`);
    await capturar(cel.p, `54-producoes-celular-meus-cards-${nome}`);
    // desligar e esperar o servidor guardar antes de fechar: fechado no meio, o "meus cards" ficava ligado para a volta
    // seguinte (só a praça com o card da Lia aberta, a G5 e os Filmes na pilha)
    const desligou = guardou(cel.p);
    await pilula(cel.p, 'meus cards').click();
    await desligou;
    await cardDe(cel.p, 'Novela Sinfonia').waitFor();
    assert.deepEqual(cel.erros, []);
    await cel.ctx.close();
  }
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("DELETE FROM producoes WHERE id IN ('e2e-vt-rio', 'e2e-vt-g5')").run();
  console.log('ok: #217, #282: os Filmes e os VTs nos blocos das praças sem opção no Trello (o card num bloco só, o filme pego fica nos Filmes), e os filtros "sem designer" e "meus cards" (juntos, lembrados por pessoa, as vagas; com o movimento reduzido, nada anima), no computador e no celular');
}

/* ---------- #223, #239: a visualização (Lista ou Kanban) e o agrupamento (praça, designer ou atração) ---------- */
async function asVisoes(navegador, url, db, api) {
  const agoraIso = new Date().toISOString();
  // o palco: os VTs (o do Rio com a Dora e a Lia), a Novela com a Dora e o Enzo, o Jogo Final entregue pela Dora, o
  // resto sem designer na Entrada (com o filme)
  const vt = db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)");
  vt.run('e2e-vt-rio', `RIO VT Convenção ${dm(5)}`, 'RJ', 'produzindo', JSON.stringify(['Dora Lima', 'Lia Moraes']), agoraIso, agoraIso);
  vt.run('e2e-vt-g5', `VT Upfront ${dm(6)}`, 'G5', 'entrada', '[]', agoraIso, agoraIso);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']));
  db.prepare("UPDATE producoes SET etapa = 'entregue', designers = ?, entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(JSON.stringify(['Dora Lima']), ha(1));
  db.prepare('DELETE FROM campanhas_producoes').run();
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  // #419: os Filmes e os VTs abrem com as praças; aqui a pessoa já os recolheu (a pilha deste cenário conta com eles)
  const limpo = { 'producoes.recolhidos': ['FILMES', 'VTS'], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } };
  assert.equal((await preferir(limpo)).status, 200);
  // as categorias das atrações (o cadastro de atrações, pelo vocabulário)
  const lida = await (await fetch(`${api}/producoes/por-praca`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  const atracoes = [...new Set(lida.blocos.flatMap((b) => Object.values(b.colunas).flat()).map((c) => c.atracao).filter(Boolean))];
  const categoria = (a) => (/festa|show/i.test(a) ? 'Shows' : '');
  const vocab = { ...VOCAB, programas: atracoes.map((nome) => ({ nome, chaves: [], ...(categoria(nome) ? { categoria: categoria(nome) } : {}) })) };
  const guardou = (p) => p.waitForResponse((r) => new URL(r.url()).pathname === '/api/eu/preferencias' && r.request().method() === 'PUT' && r.ok());
  const opcao = (p, qual, id) => p.locator(`.prod-visoes .prod-${qual} [role="radio"][data-${qual}="${id}"]`);
  /** Escolher uma opção: a escolha nova vai para as preferências, inteira. */
  const escolher = async (p, qual, id, esperado) => {
    const gravou = guardou(p);
    await opcao(p, qual, id).click();
    assert.deepEqual(JSON.parse((await gravou).request().postData()), { 'producoes.visao': esperado });
  };
  const nomesDosGrupos = (p) => p.locator('.prod-grupo .prod-grupo-nome > span:first-child').allTextContents();
  const blocosDoKanban = (p) => p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  /** Em cada linha da Lista à vista: a claquete no primeiro filho e o status no último. */
  const ordemNasLinhas = (p) =>
    p.locator('.prod-grupos .prod-card').evaluateAll((cs) =>
      cs.filter((c) => c.getBoundingClientRect().height > 0).map((c) => ({ claqueteNoComeco: !!c.firstElementChild?.querySelector('.prod-claquete') || !!c.firstElementChild?.matches('.prod-claquete'), statusNoFim: !!c.lastElementChild?.matches('.prod-status') })),
    );
  /** No Kanban, toda coluna vazia é fina (estreita, com o nome na vertical) e toda coluna com card tem a largura de leitura. */
  const colunasNoKanban = (p) =>
    p.locator('.prod-bloco:not(.recolhido) .prod-coluna').evaluateAll((cs) =>
      // (os cards pela contagem da coluna: os das divisórias recolhidas, #284, não estão na tela)
      cs.map((c) => ({ coluna: `${c.closest('.prod-bloco').dataset.praca}/${c.dataset.coluna}`, cards: Number(c.querySelector('h3 .prod-conta').textContent), fina: c.classList.contains('fina'), compacta: c.classList.contains('compacta'), largura: Math.round(c.getBoundingClientRect().width), vertical: getComputedStyle(c.querySelector('.prod-coluna-nome')).writingMode })),
    );
  const colunasCertas = async (p, onde, celular = false) => {
    const cs = await colunasNoKanban(p);
    assert.ok(cs.length > 0, `${onde}: há colunas`);
    for (const c of cs) {
      assert.equal(c.fina, !c.cards, `${onde}: ${c.coluna}, a vazia fina e a com card larga (${JSON.stringify(c)})`);
      // (#412: a compacta, a Entregue de início, tem a largura mínima dela)
      if (!celular) assert.ok(c.fina ? c.largura < 50 && c.vertical === 'vertical-rl' : c.largura >= (c.compacta ? 169 : 200), `${onde}: ${c.coluna}, a largura (${JSON.stringify(c)})`);
    }
  };
  const semUnha = (p) =>
    p.locator('.prod-grupo, .prod-grupos .prod-card, .prod-bloco').evaluateAll((es) => es.every((e) => parseFloat(getComputedStyle(e).borderLeftWidth) <= 1 && ![...getComputedStyle(e).boxShadow.matchAll(/(-?[\d.]+)px -?[\d.]+px[^,]*inset|inset[^,]*?(-?[\d.]+)px/g)].some((m) => Math.abs(parseFloat(m[1] ?? m[2])) > 1)));

  for (const tema of ['light', 'dark']) {
    const nome = tema === 'dark' ? 'escuro' : 'claro';
    assert.equal((await preferir(limpo)).status, 200);
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema }, '#/designer/producoes', { vocab });
    await p.locator('.prod-bloco').first().waitFor();
    await quieta(p);
    // os dois seletores, independentes: a escolhida com o nome; as outras só com o ícone, o nome no title e no aria-label
    const seletor = (qual) =>
      p.locator(`.prod-visoes .prod-${qual} [role="radio"]`).evaluateAll((bs, q) => bs.map((b) => ({ id: b.dataset[q], marcada: b.getAttribute('aria-checked') === 'true', nome: b.getAttribute('aria-label'), title: !!b.title, nomeAVista: b.querySelector('.seletor-com-icones-nome').getBoundingClientRect().width > 0, icone: !!b.querySelector('.icone-do-seletor svg') })), qual);
    assert.deepEqual(await seletor('visualizacao'), [
      { id: 'lista', marcada: false, nome: 'Lista', title: true, nomeAVista: false, icone: true },
      { id: 'kanban', marcada: true, nome: 'Kanban', title: true, nomeAVista: true, icone: true },
    ]);
    assert.deepEqual(await seletor('agrupamento'), [
      { id: 'praca', marcada: true, nome: 'Praça', title: true, nomeAVista: true, icone: true },
      { id: 'designer', marcada: false, nome: 'Designer', title: true, nomeAVista: false, icone: true },
      { id: 'atracao', marcada: false, nome: 'Atração', title: true, nomeAVista: false, icone: true },
    ]);

    // 1. Kanban × Praça: os blocos de sempre (as praças, os filmes e os VTs); toda coluna vazia fina
    // (#284: as abertas lado a lado; as recolhidas na pilha, à esquerda, os Filmes e os VTs no fim)
    assert.deepEqual(await blocosDoKanban(p), ['G5', 'SP']);
    assert.deepEqual(await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca)), ['RJ', 'INTER', 'FILMES', 'VTS']);
    await colunasCertas(p, 'Kanban por praça');
    // com os filmes e os VTs abertos, a área rola para o lado, sem nada cortado
    await abrirAsPracas(p, ['FILMES', 'VTS']);
    await quieta(p);
    // (a janela estreita: as três abertas, cada uma com o mínimo das colunas dela, não cabem)
    await p.setViewportSize({ width: 1000, height: 1000 });
    await quieta(p);
    const area = await p.locator('.prod-blocos').evaluate((a) => ({ rola: a.scrollWidth > a.clientWidth + 1, overflow: getComputedStyle(a).overflowX }));
    assert.ok(area.rola && area.overflow === 'auto', `no Kanban, a área rola para o lado (${JSON.stringify(area)})`);
    await colunasCertas(p, 'Kanban por praça, a 1000 px');
    assert.deepEqual(await passamDaBorda(p), [], 'a 1000 px, nada passa da borda do card');
    await p.setViewportSize({ width: COMPUTADOR, height: 1000 });
    await quieta(p);
    await colunasCertas(p, 'Kanban por praça, com os filmes e os VTs');
    assert.deepEqual(await passamDaBorda(p), [], 'no Kanban, nada passa da borda do card');
    await capturar(p, `70-kanban-praca-${nome}`);
    await p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = a.scrollWidth));
    await quieta(p);
    await capturar(p, `71-kanban-praca-rolada-${nome}`);
    await p.locator('.prod-blocos').evaluate((a) => (a.scrollLeft = 0));

    // 2. Kanban × Designer: uma faixa de colunas por designer; a de dois designers no bloco de cada um (#363); os cards deslizam
    if (tema === 'light') await gravarMovimento(p);
    await escolher(p, 'agrupamento', 'designer', { visualizacao: 'kanban', agrupamento: 'designer' });
    await p.locator('.prod-bloco[data-praca="sem-designer"]').waitFor();
    if (tema === 'light') assert.ok((await movimento(p)).some((x) => x.startsWith('deslize card ')), 'trocar o agrupamento leva os cards para o lugar novo');
    await quieta(p);
    assert.equal(await opcao(p, 'agrupamento', 'designer').locator('.icone-do-seletor[data-escolhido]').count(), 1, 'o ícone escolhido dá o pulinho');
    // (#284: o Entregue de 7 dias traz o Jogo Antigo, do Enzo)
    // #350: os Filmes e os VTs são praças: por designer, o card deles vai para o designer (ou para o Sem designer)
    // #363: a Produção de vários designers no bloco de cada um (o VT do Rio, da Dora e da Lia, também no da Lia, você)
    assert.deepEqual(await blocosDoKanban(p), ['sem-designer', 'designer:LIA MORAES', 'designer:DORA LIMA', 'designer:ENZO PRADO']);
    assert.deepEqual(await textos(p.locator('.prod-bloco .prod-sigla')), ['Sem designer', 'Lia Moraes', 'Dora Lima', 'Enzo Prado']);
    for (const d of ['DORA LIMA', 'LIA MORAES']) assert.equal(await coluna(p, `designer:${d}`, 'produzindo').locator('.prod-card', { hasText: 'RIO VT Convenção' }).count(), 1, `#363: o VT do Rio no bloco de ${d}`);
    assert.equal(await cardDe(p, 'RIO VT Convenção').count(), 2, '#363: o VT do Rio nos dois blocos');
    assert.equal(await p.locator('.prod-bloco[data-praca="sem-designer"] .prod-card', { hasText: 'Filme da Tarde' }).count(), 1, 'o filme sem designer no Sem designer');
    for (const d of ['DORA LIMA', 'ENZO PRADO']) assert.equal(await coluna(p, `designer:${d}`, 'produzindo').locator('.prod-card', { hasText: 'Novela Sinfonia' }).count(), 1, `#363: a Novela no bloco de ${d}`);
    assert.equal(await coluna(p, 'designer:DORA LIMA', 'entregue').locator('.prod-card', { hasText: 'Jogo Final' }).count(), 1);
    // #363: as contagens de cada bloco contam o card uma vez em cada (a Lia: o VT; a Dora: o VT, a Novela e o Jogo Final)
    const totalDo = async (d) => (await p.locator(`.prod-bloco[data-praca="designer:${d}"] .prod-total`).textContent()).trim();
    assert.deepEqual([await totalDo('LIA MORAES'), await totalDo('DORA LIMA')], ['1 produção', '3 produções']);
    assert.deepEqual(await contas(p, 'designer:LIA MORAES'), [0, 1, 0]);
    assert.deepEqual(await contas(p, 'designer:DORA LIMA'), [0, 2, 1]);
    // #363: abrir a cópia do bloco da Lia abre a Produção (e o Esc a fecha)
    const copiaDaLia = coluna(p, 'designer:LIA MORAES', 'produzindo').locator('.prod-card', { hasText: 'RIO VT Convenção' });
    await copiaDaLia.locator('.prod-claquete').click();
    await p.locator('.pa[data-producao="e2e-vt-rio"]').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.pa[data-producao="e2e-vt-rio"]').waitFor({ state: 'detached' });
    await quieta(p);
    // #363: arrastar a cópia do bloco da Lia: só as colunas do bloco dela aceitam (o da Dora, não); solto no lugar, nada muda
    await arrastar(p, copiaDaLia, coluna(p, 'designer:LIA MORAES', 'produzindo'), async () => {
      const aceitam = await p.locator('.prod-coluna.aceita').evaluateAll((cs) => cs.map((c) => `${c.closest('.prod-bloco').dataset.praca}/${c.dataset.coluna}`));
      assert.ok(aceitam.length > 0 && aceitam.every((x) => x.startsWith('designer:LIA MORAES/')), `#363: só o bloco de onde o card saiu aceita (${aceitam})`);
    });
    await quieta(p);
    assert.deepEqual(await contas(p, 'designer:LIA MORAES'), [0, 1, 0], 'solto no lugar, nada muda');
    await p.evaluate(() => document.activeElement?.blur());
    await p.mouse.move(5, 300);
    assert.equal(await p.locator('.prod-bloco .prod-alca').count(), 0, 'os grupos não se arrastam');
    await colunasCertas(p, 'Kanban por designer');
    assert.ok(await semUnha(p));
    await capturar(p, `72-kanban-designer-${nome}`);

    // 3. Kanban × Atração
    await escolher(p, 'agrupamento', 'atracao', { visualizacao: 'kanban', agrupamento: 'atracao' });
    await p.locator('.prod-bloco[data-praca="categoria:SHOWS"]').waitFor();
    await quieta(p);
    assert.deepEqual(await blocosDoKanban(p), ['categoria:SHOWS', 'sem-categoria']);
    await colunasCertas(p, 'Kanban por atração');
    await capturar(p, `73-kanban-atracao-${nome}`);

    // 4. Lista × Atração: as categorias com as atrações dentro; a claquete primeiro e o status por último
    await escolher(p, 'visualizacao', 'lista', { visualizacao: 'lista', agrupamento: 'atracao' });
    await p.locator('.prod-grupos').waitFor();
    await quieta(p);
    assert.equal(await p.locator('.prod-bloco').count(), 0, 'na Lista, sem os blocos');
    assert.deepEqual(await nomesDosGrupos(p), ['Shows', 'Sem categoria']);
    const andando = lida.blocos.filter((b) => b.praca !== 'VTS').flatMap((b) => [...b.colunas.entrada, ...b.colunas.produzindo]);
    const deShows = [...new Set(andando.map((c) => c.atracao).filter((a) => categoria(a) === 'Shows'))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const shows = p.locator('.prod-grupo', { has: p.locator('.prod-grupo-nome', { hasText: 'Shows' }) });
    assert.deepEqual(await textos(shows.locator('.prod-grupo-parte h3')), deShows.map((a) => `${a} · ${andando.filter((c) => c.atracao === a).length}`), 'as atrações dentro da categoria');
    assert.ok((await ordemNasLinhas(p)).every((o) => o.claqueteNoComeco && o.statusNoFim), 'a claquete primeiro e o status por último');
    await capturar(p, `74-lista-atracao-${nome}`);

    // 5. Lista × Designer: o Sem designer primeiro, "com" o outro designer, os entregues recolhidos, recolher e filtrar
    await escolher(p, 'agrupamento', 'designer', { visualizacao: 'lista', agrupamento: 'designer' });
    await p.locator('.prod-grupo[data-tipo="sem-designer"]').waitFor();
    await quieta(p);
    assert.deepEqual(await nomesDosGrupos(p), ['Sem designer', 'Lia Moraes', 'Dora Lima', 'Enzo Prado']);
    // #350: o Sem designer numa parte só, com o filme e o VT sem designer (os Filmes e os VTs são praças)
    assert.deepEqual(await textos(p.locator('.prod-grupo[data-tipo="sem-designer"] .prod-grupo-parte h3')), []);
    assert.equal(await p.locator('.prod-grupo[data-tipo="sem-designer"] .prod-card').count(), 5);
    assert.equal(await p.locator('.prod-grupo[data-tipo="sem-designer"] .prod-card', { hasText: 'Filme da Tarde' }).count(), 1);
    const dora = p.locator('.prod-grupo', { has: p.locator('.prod-grupo-nome', { hasText: 'Dora Lima' }) });
    assert.equal((await dora.locator('.prod-card', { hasText: 'Novela Sinfonia' }).locator('.prod-designers-nomes').textContent()).trim(), 'com Enzo Prado');
    // (#350: a Novela e o VT do Rio, que agora fica com a Dora)
    assert.deepEqual(await textos(dora.locator('.prod-carga > span:not(.prod-barra)')), ['2 em andamento']);
    // #363: o VT do Rio também no grupo da Lia, "com" a Dora; a contagem de cada grupo o conta uma vez
    const lia = p.locator('.prod-grupo', { has: p.locator('.prod-grupo-nome', { hasText: 'Lia Moraes' }) });
    assert.equal((await lia.locator('.prod-card', { hasText: 'RIO VT Convenção' }).locator('.prod-designers-nomes').textContent()).trim(), 'com Dora Lima');
    assert.deepEqual([await lia.locator('.prod-grupo-topo .prod-conta').textContent(), await dora.locator('.prod-grupo-topo .prod-conta').textContent()].map((t) => t.trim()), ['1', '3']);
    const mais = dora.locator('.prod-mais');
    assert.equal((await mais.textContent()).replace(/\s+/g, ' ').trim(), '+ 1 entregue nos últimos dias', 'fora da busca, como antes');
    await mais.click();
    await dora.locator('.prod-grupo-entregues .artes-dobra:not([data-dobrada]) .prod-card', { hasText: 'Jogo Final' }).waitFor();
    await quieta(p);
    assert.deepEqual(await passamDaBorda(p), [], 'na Lista, nada passa da borda');
    assert.ok(await semUnha(p));
    await capturar(p, `75-lista-designer-${nome}`);
    await dora.locator('.prod-grupo-chev').click();
    await dora.locator(':scope[data-recolhido]').waitFor();
    await dora.locator('.prod-grupo-topo').click();
    await dora.locator(':scope:not([data-recolhido])').waitFor();
    await pilula(p, 'meus cards').click();
    if (tema === 'light') await p.waitForFunction(() => document.querySelectorAll('.prod-grupo-cards > .vaga-y.saindo').length > 0);
    await p.waitForFunction(() => !document.querySelector('.prod-grupo-cards > .vaga-y.saindo'));
    assert.deepEqual((await p.locator('.prod-grupos .prod-card .prod-claquete-texto').allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim()), [`RIO VT Convenção ${dm(5)}`, `RIO VT Convenção ${dm(5)}`], '"meus cards" acha a de dois designers (#363: no grupo da Lia e no da Dora)');
    await pilula(p, 'meus cards').click();
    await cardDe(p, 'Novela Sinfonia').first().waitFor();
    await quieta(p);

    // 6. Lista × Praça: um grupo por praça, na ordem de sempre, com os filmes e os VTs
    await escolher(p, 'agrupamento', 'praca', { visualizacao: 'lista', agrupamento: 'praca' });
    await p.locator('.prod-grupo[data-grupo="G5"]').waitFor();
    await quieta(p);
    // (#284: na ordem da pessoa: abrir os Filmes e os VTs no Kanban os levou para a frente)
    assert.deepEqual(await p.locator('.prod-grupo').evaluateAll((gs) => gs.map((g) => g.dataset.grupo)), ['VTS', 'FILMES', 'G5', 'SP', 'RJ', 'INTER']);
    assert.ok((await ordemNasLinhas(p)).every((o) => o.claqueteNoComeco && o.statusNoFim));
    await capturar(p, `76-lista-praca-${nome}`);

    // a busca vale (#350): na própria Lista, só as linhas que batem; o Esc volta, ainda na Lista
    await p.keyboard.press('/');
    await p.keyboard.type('jogo');
    await p.locator('.prod-na-busca').waitFor();
    await p.waitForFunction(() => { const cs = [...document.querySelectorAll('.prod-grupos .vaga-y:not(.saindo) .prod-card .prod-claquete')]; return cs.length > 0 && cs.every((e) => e.textContent.startsWith('Jogo')); });
    await p.keyboard.press('Escape');
    await p.locator('.prod-na-busca').waitFor({ state: 'detached' });
    await p.locator('.prod-grupos').waitFor();
    // lembrada: recarregada, a Lista por praça
    await p.reload();
    await p.locator('.prod-grupo[data-grupo="G5"]').waitFor();
    assert.equal(await opcao(p, 'visualizacao', 'lista').getAttribute('aria-checked'), 'true');
    assert.equal(await opcao(p, 'agrupamento', 'praca').getAttribute('aria-checked'), 'true');
    // de volta ao Kanban por praça
    await escolher(p, 'visualizacao', 'kanban', { visualizacao: 'kanban', agrupamento: 'praca' });
    await p.locator('.prod-bloco').first().waitFor();
    assert.equal(await p.locator('.prod-grupos').count(), 0);
    assert.deepEqual(aoTrello, []);
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // a escolha de antes (#223) é migrada: a Lista "por designer, empilhada" de antes abre na Lista por designer
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("UPDATE preferencias SET valor = ? WHERE email = ? AND chave = 'producoes.visao'").run(JSON.stringify({ visao: 'designer', layout: 'empilhado' }), LIA);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { vocab });
    await p.locator('.prod-grupo[data-tipo="sem-designer"]').waitFor();
    assert.equal(await opcao(p, 'visualizacao', 'lista').getAttribute('aria-checked'), 'true');
    assert.equal(await opcao(p, 'agrupamento', 'designer').getAttribute('aria-checked'), 'true');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // com o movimento reduzido, nada anima: nem a troca, nem o filtro, nem o recolher
  assert.equal((await preferir(limpo)).status, 200);
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' }, '#/designer/producoes', { vocab });
    await p.locator('.prod-bloco').first().waitFor();
    await quieta(p);
    await gravarMovimento(p);
    await p.evaluate(() => {
      window.__animadas = [];
      // o que se mexe: com o movimento reduzido, o app põe toda transição em 0,01 ms (estilos.css), que não se vê
      const seVe = (e) => getComputedStyle(e.target).transitionDuration.split(',').some((d) => parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000) > 1);
      document.addEventListener('animationstart', (e) => e.target.closest?.('.prod-grupos, .prod-visoes') && window.__animadas.push(e.animationName), true);
      document.addEventListener('transitionrun', (e) => e.target.closest?.('.prod-grupos') && seVe(e) && window.__animadas.push(`transição ${e.propertyName} ${e.target.className}`), true);
    });
    await opcao(p, 'visualizacao', 'lista').click();
    await p.locator('.prod-grupos').waitFor();
    await opcao(p, 'agrupamento', 'designer').click();
    await p.locator('.prod-grupo[data-tipo="sem-designer"]').waitFor();
    await pilula(p, 'sem designer').click();
    await p.locator('.prod-grupo').first().locator('.prod-grupo-chev').click();
    await opcao(p, 'visualizacao', 'kanban').click();
    await p.waitForTimeout(400);
    assert.deepEqual((await movimento(p)).filter((m) => m.startsWith('deslize')), [], 'com o movimento reduzido, nenhum card desliza');
    assert.deepEqual(await p.evaluate(() => window.__animadas), [], 'com o movimento reduzido, nada anima nas visões');
    await pilula(p, 'sem designer').click();
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // no tablet e no celular, claro e escuro: as 6 combinações, sem rolar a página para o lado; no tablet, o Kanban rola a
  // área para o lado e a coluna vazia é fina; no celular, as colunas uma embaixo da outra
  for (const [aparelho, onde] of [['iPad Mini', 'tablet'], ['iPhone 13', 'celular']]) {
    for (const tema of ['light', 'dark']) {
      const nome = tema === 'dark' ? 'escuro' : 'claro';
      assert.equal((await preferir(limpo)).status, 200);
      const { ctx, p, erros } = await abrir(navegador, url, { ...devices[aparelho], colorScheme: tema }, '#/designer/producoes', { vocab });
      await p.locator('.prod-bloco').first().waitFor();
      await quieta(p);
      if (onde === 'celular') {
        const alturas = await p.locator('.prod-visoes [role="radio"]').evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().height));
        assert.ok(alturas.every((h) => h >= DEDO), `no celular, os seletores no tamanho do dedo (${alturas})`);
      }
      for (const [visualizacao, agrupamento] of [['kanban', 'praca'], ['kanban', 'designer'], ['kanban', 'atracao'], ['lista', 'atracao'], ['lista', 'designer'], ['lista', 'praca']]) {
        if ((await opcao(p, 'visualizacao', visualizacao).getAttribute('aria-checked')) !== 'true') await opcao(p, 'visualizacao', visualizacao).click();
        if ((await opcao(p, 'agrupamento', agrupamento).getAttribute('aria-checked')) !== 'true') await opcao(p, 'agrupamento', agrupamento).click();
        await p.locator(visualizacao === 'kanban' ? '.prod-blocos > .prod-bloco' : '.prod-grupos .prod-grupo').first().waitFor();
        await quieta(p);
        const combinacao = `${onde} ${nome}: ${visualizacao} por ${agrupamento}`;
        await semRolagemDeLado(p, combinacao);
        assert.ok(await p.evaluate(() => [...document.querySelectorAll('.prod-cabeca *, .prod-grupo')].every((e) => e.getBoundingClientRect().right <= innerWidth + 1)), `${combinacao}: o topo e os grupos cabem na largura`);
        assert.deepEqual(await passamDaBorda(p), [], `${combinacao}: nada passa da borda`);
        if (visualizacao === 'kanban') await colunasCertas(p, combinacao, onde === 'celular');
        // (#284: por praça, a que cabe aberta e as outras na pilha, sem rolar; por grupo, todos abertos, a área rola)
        if (visualizacao === 'kanban' && onde === 'tablet' && agrupamento !== 'praca') {
          const rola = await p.locator('.prod-blocos').evaluate((a) => a.scrollWidth > a.clientWidth + 1);
          assert.ok(rola, `${combinacao}: a área rola para o lado`);
        }
        await capturar(p, `77-${onde}-${visualizacao}-${agrupamento}-${nome}`);
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }
  }
  assert.equal((await preferir(limpo)).status, 200);
  db.prepare("DELETE FROM producoes WHERE id IN ('e2e-vt-rio', 'e2e-vt-g5')").run();
  console.log('ok: #223, #239: a visualização (Lista ou Kanban) e o agrupamento (praça, designer, atração), independentes, nas 6 combinações (lembradas, a de antes migrada); no Kanban, a coluna vazia fina e a área rolando para o lado; a de vários designers no bloco de cada um (#363); os filtros e a busca; nada anima com o movimento reduzido; no computador, no tablet e no celular, claro e escuro');
}

/**
 * #240, a revisão informativa como o card: o roteiro (fictício) da Festa na Praça, que veio da redação (a praça travada),
 * já no Trello e com a Produção. O topo: o voltar com o destino (a Fila, pelo link direto), o título que dá o apelido
 * ali mesmo (como o card aberto) e o botão do Trello, a peça única no azul do Trello. A claquete preta: sem o "?" no fim,
 * a prioridade logo depois do nome, sem as pessoas e sem a linha do apelido. As informações: o status (a etapa), o
 * andamento, o redator, o editor (da Pauta, sem "incluir") e o designer com as bolinhas e o balão. A alteração incluída
 * na revisão vai para a lista própria e para o checklist do Trello com "ALTERAÇÃO: ". O Marcações | Original e o cadeado no
 * canto da folha não se sobrepõem, nada se cruza e nenhum risco é reto. No computador e no celular, no claro e no escuro,
 * com as capturas.
 */
async function aRevisaoInformativa(navegador, url, db, api, chamadasAoTrello, itensDe = null) {
  const ID = 'roteiro-festa-e2e';
  const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', sugerido: false } }] })) });
  const doc = { type: 'doc', content: [P('LOC: A FESTA ESTÁ CHEGANDO.'), P({ a: 'HOJE', id: 'f1' }), P('LOC: NA PRAÇA, COM A BANDA.'), P({ a: 'SÁBADO, DEPOIS DO JORNAL', id: 'f2' })] };
  const dia = new Date(agora + 3 * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const meta = { claquete: `Festa na Praça ${dm(3)} SP`, titulo: 'Festa na Praça', programa: 'Festa na Praça', tipoPrograma: 'shows', dataExibicao: dia, capitulo: null, edicao: '', praca: 'SP', redator: 'Rita Sousa', editor: 'Edu Lopes', locutor: 'Locutor Fictício', selo: 'A12', duracaoAlvoSeg: 30, duracaoModo: 'max', layout: 'padrao', status: 'rascunho' };
  // veio da redação (o escrito de onde saiu) e do Word (o original, para o Marcações | Original no canto da folha)
  // a Lia (a designer, ligada ao cadastro) revisa o roteiro dela
  db.prepare('UPDATE roteiros SET meta = ?, doc = ?, escrito_de = ?, dono_email = ?, dono_nome = ?, ydoc = NULL WHERE id = ?').run(JSON.stringify(meta), JSON.stringify(doc), 'escrito-ficticio-e2e', LIA, 'Lia Moraes', ID);
  db.prepare("INSERT OR REPLACE INTO originais (roteiro_id, nome, tipo, dados, em) VALUES (?, 'festa-na-praca.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ?, ?)").run(ID, Buffer.from('docx fictício'), new Date().toISOString());
  db.prepare("UPDATE envios SET estado = 'enviado', url = ? WHERE roteiro_id = ?").run(`https://trello.com/c/${card(2).slice(0, 8)}`, ID);
  db.prepare("UPDATE producoes SET designers = '[\"Lia Moraes\"]' WHERE claquete LIKE 'Festa na Praça%'").run();
  const producao = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;

  const regras = [
    { onde: 'o canto da folha', filhos: '.canto-da-folha' },
    // o Marcações | Original e o cadeado não ficam por cima do texto
    // (o minimapa, #257, fica no recuo da direita do corpo, ao lado do texto: o e2e dele confere que não cobre o texto)
    { onde: 'a folha', filhos: 'article.folha', exceto: ['camada-riscos', 'minimapa-trilho'] },
    { onde: 'o topo', filhos: '.topo-esq' },
    { onde: 'o lado', filhos: 'aside.lado' },
    { onde: 'as informações', itens: '.ir-status > *', bloco: '.info-da-revisao' },
    { onde: 'as pessoas', filhos: '.ir-pessoas dd' },
    { onde: 'a claquete', filhos: '.claquete .nome-e-depois' },
  ];
  for (const [onde, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 1000 } }], ['celular', { ...devices['iPhone 13'], deviceScaleFactor: undefined }]]) {
    for (const tema of ['light', 'dark']) {
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, `#/r/${ID}`, { email: LIA });
      // a Festa na lista de prioridade (a lista é do Postgres do Teable, que este teste não tem): o andamento diz
      await ctx.route('**/api/andamento', async (r) => {
        const j = await (await r.fetch()).json();
        j[ID] = { status: [], designers: [], entregue: false, entrega: null, ...j[ID], prioridade: true };
        await r.fulfill({ json: j });
      });
      await p.reload();
      await p.locator('.info-da-revisao .ir-status').waitFor({ timeout: 30000 });
      await p.waitForFunction(() => /Entrada|Produzindo|Entregue/.test(document.querySelector('.ir-status')?.textContent ?? ''), null, { timeout: 15000 });
      const celular = onde === 'celular';
      // o voltar: a mesma peça do roteiro aberto, com o destino; pelo link direto, a Fila
      assert.equal((await p.locator('.topo .aberto-voltar').innerText()).trim(), 'Fila', `${onde}: o voltar diz o destino`);
      // a claquete sem o "?" no fim; a prioridade dentro da claquete preta, logo depois do nome
      const titulo = (await p.locator('.topo .trilha').innerText()).trim();
      assert.ok(!titulo.endsWith('?'), `${onde}: o título sem o "?" (${titulo})`);
      assert.ok(!/prioridade/.test(titulo), `${onde}: a prioridade saiu do topo`);
      if (celular) await p.locator('.ficha-resumo').tap();
      // a prioridade (#247): só o grifo no título do topo; nenhuma palavra de prioridade na claquete preta
      await p.locator('.topo .trilha .grifo-prioridade[data-prioridade="com"] .marca-texto').waitFor({ timeout: 5000 });
      assert.equal(await p.locator('.prio-nota, .cu-prioridade').count(), 0, `${onde}: nenhum texto de prioridade, só o grifo`);
      // sem a linha do apelido na claquete; as pessoas (#343) dentro dela, com as bolinhas
      assert.equal(await p.locator('.claquete .dupla, .claquete .apelido-claquete').count(), 0, `${onde}: a claquete sem o apelido`);
      // a praça veio com o roteiro da redação: o seletor compacto (#343) travado, com o porquê
      const praca = p.locator('.claquete .praca-c .escolha-no-balao');
      assert.equal(await praca.count(), 1, `${onde}: a praça`);
      assert.ok(await praca.isDisabled(), `${onde}: a praça da redação fica travada`);
      assert.match((await praca.getAttribute('title')) ?? '', /redação/, `${onde}: o porquê da praça travada`);
      // as informações (#343): o estado no topo e a linha do tempo do card
      const info = p.locator('.info-da-revisao');
      assert.match(await info.locator('.ir-status').innerText(), /no Trello/i, `${onde}: o status da Produção`);
      // (#371: no celular, a linha do tempo é a seção do card aberto, fechada, com o último evento)
      assert.equal(await info.locator('.ir-status + .ir-tempo-recolhe').count(), 1, `${onde}: o andamento embaixo do estado, na linha do tempo (sem evento, o "nada ainda" do card)`);
      // o redator, o editor e o designer com as bolinhas, na claquete; o balão do redator tem a troca (o palpite e a lista)
      const pessoas = p.locator('.claquete .ir-pessoas');
      assert.equal(await pessoas.locator('.cu-pessoa').count(), 3, `${onde}: o redator, o editor e o designer com as bolinhas`);
      await pessoas.locator('.ir-redator .cu-pessoa').click();
      await p.locator('.cu-balao-pessoa').waitFor({ timeout: 5000 });
      assert.match(await p.locator('.cu-balao-pessoa').innerText(), /Rita Sousa[\s\S]*Redator/, `${onde}: o balão do redator com o nome completo`);
      await p.locator('.cu-balao-pessoa').getByRole('button', { name: 'Trocar o redator' }).click();
      await p.locator('.ir-redator .escolha-nome-menu').waitFor({ timeout: 5000 });
      await capturar(p, `revisao-${onde}-${tema === 'light' ? 'claro' : 'escuro'}-trocar-o-redator`);
      await p.keyboard.press('Escape');
      await p.mouse.click(5, 5);
      assert.equal(await p.getByText(/incluir editor/i).count(), 0, `${onde}: sem o "incluir editor"`);
      assert.equal(await p.locator('.pendencias-editor li', { hasText: 'Sem editor' }).getByRole('button', { name: 'Escolher' }).count(), 0, `${onde}: o editor não se escolhe na revisão`);
      await pessoas.locator('.cu-pessoa', { hasText: 'Lia' }).click();
      await p.locator('.cu-balao-pessoa').waitFor({ timeout: 5000 });
      assert.match(await p.locator('.cu-balao-pessoa').innerText(), /Lia Moraes/, `${onde}: o balão com o nome completo`);
      await p.evaluate(() => scrollTo(0, 0));
      await capturar(p, `revisao-${onde}-${tema === 'light' ? 'claro' : 'escuro'}-balao`);
      await p.keyboard.press('Escape');
      await p.locator('.cu-balao-pessoa').waitFor({ state: 'detached', timeout: 5000 }).catch(() => p.mouse.click(5, 300));
      // o botão do Trello: a peça única, no azul do Trello
      const trello = p.locator('.botao-do-trello').first();
      assert.equal(await trello.getAttribute('aria-label'), 'Abrir no Trello', `${onde}: o botão do Trello`);
      assert.ok((await trello.getAttribute('href'))?.startsWith('https://trello.com/'), `${onde}: o link do card`);
      const [cor, azul] = await trello.evaluate((e) => {
        const a = document.createElement('i');
        a.style.color = 'var(--trello)';
        document.body.appendChild(a);
        const c = getComputedStyle(a).color;
        a.remove();
        return [getComputedStyle(e).color, c];
      });
      assert.equal(cor, azul, `${onde}: o Trello no azul do Trello`);
      // nada se sobrepõe, nenhum risco reto, nada de check verde, sem rolar para o lado
      assert.deepEqual(await sobreposicoes(p, regras), [], `${onde} (${tema}): nada se sobrepõe`);
      assert.deepEqual(await riscosRetos(p), [], `${onde} (${tema}): os riscos à mão`);
      assert.deepEqual(await checksVerdes(p), [], `${onde} (${tema}): nada de check verde`);
      assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${onde} (${tema}): nada de check verde · sem letra à mão nem texto torto (#262)`);
      assert.deepEqual(await rolagemNosCantos(p), [], `#254, a barra fora do canto: ${`${onde} (${tema}): nada de check verde`}`);
      await semRolagemDeLado(p, `${onde} (${tema})`);
      if (!celular) {
        // o canto da folha (#279): o cadeado (só o ícone), o Coluna | Página e o Marcações | Original, com ícones (a não
        // escolhida só com o ícone), todos na mesma altura e no mesmo centro
        assert.deepEqual(await p.locator('.canto-da-folha > *').evaluateAll((es) => es.map((e) => (e.classList.contains('cadeado-do-texto') ? 'cadeado' : e.classList.contains('vista-folha') ? 'seletor' : e.classList.contains('folha-do-texto') ? 'folha' : e.className))), ['cadeado', 'folha', 'seletor'], 'o cadeado, a folha (#257) e o seletor da vista');
        assert.deepEqual(await p.locator('.canto-da-folha [role="radio"]').evaluateAll((es) => es.map((e) => e.getAttribute('aria-label'))), ['Coluna', 'Página', 'Marcações', 'Original'], 'os nomes do canto da folha (#279)');
        const caixas = await p.locator('.canto-da-folha > *').evaluateAll((es) => es.map((e) => e.getBoundingClientRect()).map((b) => ({ altura: b.height, centro: b.top + b.height / 2 })));
        for (const c of caixas.slice(1)) {
          assert.ok(Math.abs(c.altura - caixas[0].altura) < 0.5, `o cadeado na altura dos seletores (${JSON.stringify(caixas)})`);
          assert.ok(Math.abs(c.centro - caixas[0].centro) < 0.5, `o cadeado no centro dos seletores (${JSON.stringify(caixas)})`);
        }
        assert.equal(await p.locator('.canto-da-folha .vista-folha button[aria-checked="false"] .seletor-com-icones-nome').isVisible(), false, 'o Original não escolhido só com o ícone');
        const cadeado = p.locator('.canto-da-folha .cadeado-do-texto');
        const fechado = (await cadeado.boundingBox()).width;
        assert.ok(fechado < 40, `o cadeado só com o ícone (${fechado} px)`);
        await cadeado.hover();
        await p.waitForFunction(() => document.querySelector('.canto-da-folha .cadeado-do-texto .botao-que-se-expande-texto')?.getBoundingClientRect().width > 40, null, { timeout: 3000 });
        assert.equal(await cadeado.getAttribute('aria-label'), 'Texto travado', 'no hover, o estado do cadeado');
        assert.deepEqual(await sobreposicoes(p, regras), [], `${onde} (${tema}): nada se sobrepõe com o cadeado aberto no hover`);
        if (tema === 'light') await capturar(p, 'revisao-computador-claro-cadeado-no-hover');
        await p.mouse.move(5, 500);
      }
      await p.evaluate(() => (document.activeElement instanceof HTMLElement && document.activeElement.blur(), scrollTo(0, 0)));
      await capturar(p, `revisao-${onde}-${tema === 'light' ? 'claro' : 'escuro'}`);
      assert.deepEqual(erros, [], `${onde} (${tema}): erros na página`);
      await ctx.close();
    }
  }

  // o apelido no título, como no card aberto; o vazio volta ao original
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, `#/r/${ID}`, { email: LIA });
  await p.locator('.topo .cu-titulo').waitFor({ timeout: 30000 });
  // o botão do Trello se expande no hover, como as setas das Produções
  await p.locator('.topo .botao-do-trello').hover();
  await p.waitForFunction(() => document.querySelector('.topo .botao-do-trello .botao-que-se-expande-texto')?.getBoundingClientRect().width > 40, null, { timeout: 3000 });
  await capturar(p, 'revisao-computador-claro-trello-no-hover');
  await p.mouse.move(5, 500);
  await p.locator('.topo .cu-titulo').click();
  await p.getByRole('textbox', { name: 'Apelido da claquete' }).fill('A FESTA DA PRAÇA');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => document.querySelector('.topo .trilha')?.textContent?.includes('A FESTA DA PRAÇA'), null, { timeout: 5000 });
  assert.match((await p.locator('.topo .cu-titulo').getAttribute('title')) ?? '', /^Claquete: Festa na Praça/, 'a original na dica');
  await p.locator('.topo .cu-titulo').click();
  await p.getByRole('textbox', { name: 'Apelido da claquete' }).fill('');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => !document.querySelector('.topo .trilha')?.textContent?.includes('A FESTA DA PRAÇA'), null, { timeout: 5000 });

  // #248: as Artes num bloco só, "Do pedido" e "Alterações", a pronta riscada e o contador de todas ("N de M prontas")
  const blocoDasArtes = p.locator('aside.lado .artes-da-revisao');
  await blocoDasArtes.waitFor({ timeout: 5000 });
  assert.deepEqual((await blocoDasArtes.locator('.ar-cab > b').allTextContents()).map((t) => t.trim()), ['Do pedido', 'Alterações'], 'Do pedido e Alterações');
  assert.match(await blocoDasArtes.locator('.ar-conta').innerText(), /^\d+ de \d+ prontas?$/, 'o contador de todas');
  assert.equal(await p.locator('.info-da-revisao .ir-alteracoes').count(), 0, 'sai o bloco Alterações separado');
  // a alteração na revisão: a lista própria e o checklist do Trello com "ALTERAÇÃO: "
  const antes = chamadasAoTrello.length;
  // na rodada inteira, o card aberto universal já deixou alterações na Festa: a conta cresce uma
  const alteracoes = blocoDasArtes.locator('[data-parte="alteracoes"]');
  const jaTinha = await alteracoes.locator('.cu-alteracoes li').count();
  // #255: sem alteração, só o "+ alteração" (sai o "nenhuma alteração"); #391: o "N no texto" só no title do contador
  if (!jaTinha) assert.doesNotMatch(await alteracoes.innerText(), /nenhuma altera/, 'sem o "nenhuma alteração"');
  assert.doesNotMatch(await blocoDasArtes.innerText(), /\d+ no texto/, '#391: o "N no texto" não fica à vista');
  assert.match(await blocoDasArtes.locator('.ar-conta').getAttribute('title'), /^\d+ no texto · (\d+|nenhuma) a produzir$/, '#391: o "N no texto · M a produzir" no title');
  await alteracoes.getByRole('button', { name: '+ alteração' }).click();
  await p.getByRole('textbox', { name: 'O texto da alteração nova' }).fill('placa do patrocinador');
  await p.keyboard.press('Enter');
  await alteracoes.locator('.cu-alteracoes li', { hasText: 'PLACA DO PATROCINADOR' }).waitFor({ timeout: 5000 });
  await p.waitForFunction((n) => new RegExp(`de ${n}\\b`).test(document.querySelector('.artes-da-revisao [data-parte="alteracoes"] .cu-conta')?.textContent ?? ''), jaTinha + 1, { timeout: 5000 }).catch(async (e) => {
    throw new Error(`a alteração não ficou: ${await blocoDasArtes.innerText()}`, { cause: e });
  });
  assert.ok(chamadasAoTrello.slice(antes).some((c) => /ALTERA%C3%87%C3%83O%3A%20PLACA|ALTERAÇÃO: PLACA/.test(c)), `o checklist do Trello recebe a alteração: ${chamadasAoTrello.slice(antes).join(' | ')}`);
  const lida = await (await fetch(`${api}/producoes/aberta?producao=${producao}`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  assert.ok(lida.artesDoCard.some((a) => a.nome === 'ALTERAÇÃO: PLACA DO PATROCINADOR'), 'a alteração na Produção');
  await capturar(p, 'revisao-computador-claro-alteracao');
  if (itensDe) await oChecklistEOTexto({ p, db, api, chamadasAoTrello, itensDe, ID, producao, blocoDasArtes });
  assert.deepEqual(erros, [], 'a revisão: erros na página');
  await ctx.close();
  console.log('ok: a revisão informativa (#240)');
}

/**
 * #255, na revisão da Festa: as artes seguem o checklist do card no Trello (o nome corrigido e a marca, lidos ao abrir);
 * a arte mudada no texto do roteiro renomeia no card e no item do checklist, a nova entra nos dois, e a apagada do
 * texto pergunta antes de sair ("manter" fica); o "N no texto"; e entregar (#382) não marca nada no Trello: a revisão
 * mostra tudo riscado e sem a contagem, e a volta para a Entrada traz a contagem real de novo.
 */
async function oChecklistEOTexto({ p, db, api, chamadasAoTrello, itensDe, ID, producao, blocoDasArtes }) {
  const lerAberta = async () => (await fetch(`${api}/producoes/aberta?producao=${producao}`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
  const doPedido = () => blocoDasArtes.locator('[data-parte="pedido"] .pa-artes li');
  const semAlteracoes = (l) => l.artesDoCard.filter((a) => !a.nome.startsWith('ALTERAÇÃO')).map((a) => [a.nome, a.feita]);
  const recarregar = async () => {
    await p.reload();
    await blocoDasArtes.waitFor({ timeout: 30000 });
  };
  const P = (...partes) => ({ type: 'paragraph', content: partes.map((x) => (typeof x === 'string' ? { type: 'text', text: x } : { type: 'text', text: x.a, marks: [{ type: 'arte', attrs: { id: x.id, subtipo: '', sugerido: false } }] })) });
  const comTexto = (...artes) => db.prepare('UPDATE roteiros SET doc = ?, ydoc = NULL WHERE id = ?').run(JSON.stringify({ type: 'doc', content: [P('LOC: A FESTA ESTÁ CHEGANDO.'), ...artes.map(([a, id]) => P({ a, id }))] }), ID);

  // o texto do roteiro muda depois do envio (a leitura de antes guardou as artes do texto como estavam): a primeira
  // arte cresce e entra uma arte nova; o card e o checklist do Trello acompanham
  comTexto(['HOJE NA PRAÇA', 'f1'], ['SÁBADO, DEPOIS DO JORNAL', 'f2'], ['O CORAL', 'f3']);
  let antes = chamadasAoTrello.length;
  const depoisDoTexto = await lerAberta();
  const escritas = chamadasAoTrello.slice(antes).filter((c) => !c.startsWith('GET')).map((c) => decodeURIComponent(c));
  assert.ok(escritas.some((c) => /checkItem\/\S+ \?name=HOJE NA PRAÇA$/.test(c)), `o item do checklist renomeado: ${escritas.join(' | ')}`);
  assert.ok(escritas.some((c) => c.includes('name=O CORAL')), `a arte nova no checklist: ${escritas.join(' | ')}`);
  assert.deepEqual(semAlteracoes(depoisDoTexto), [['HOJE NA PRAÇA', false], ['O CORAL', false]], 'renomeada e a nova');
  assert.ok(depoisDoTexto.eventos.some((e) => e.tipo === 'arte-renomeada' && e.antes === 'HOJE' && e.depois === 'HOJE NA PRAÇA'), 'a renomeada na linha do tempo');

  // no Trello, a equipe corrige o nome e marca (o caso do usuário: "ON SECADA" virou "JON SECADA", 100%); o card lido
  // há pouco espera a vez de ler o Trello de novo
  await p.waitForTimeout(10_500);
  const item = itensDe(card(2)).find((i) => i.name === 'HOJE NA PRAÇA');
  assert.ok(item, `o item no checklist da Festa (${itensDe(card(2)).map((i) => i.name).join(', ')})`);
  item.name = 'HOJE NA PRAÇA DA MATRIZ';
  item.state = 'complete';
  await recarregar();
  await blocoDasArtes.locator('[data-parte="pedido"] li', { hasText: 'HOJE NA PRAÇA DA MATRIZ' }).waitFor({ timeout: 10000 });
  const lida = await lerAberta();
  assert.deepEqual(semAlteracoes(lida), [['HOJE NA PRAÇA DA MATRIZ', true], ['O CORAL', false]], 'o nome e a marca do Trello');
  assert.ok(lida.eventos.some((e) => e.tipo === 'arte-renomeada' && e.origem === 'Trello'), 'a linha do tempo diz que veio do Trello');
  assert.match(await blocoDasArtes.locator('.ar-conta').getAttribute('title'), /^\d+ no texto · /);
  await capturar(p, 'revisao-255-checklist-do-trello');

  // #414: a arte apagada do texto fica no card, como as outras: sem marca, sem riscado e sem perguntar "tirar do card /
  // manter" (#418: nem o servidor guarda mais a lista "fora do texto")
  comTexto(['HOJE NA PRAÇA', 'f1'], ['SÁBADO, DEPOIS DO JORNAL', 'f2']);
  assert.equal((await lerAberta()).foraDoTexto, undefined, 'sem a lista "fora do texto"');
  await recarregar();
  const coral = doPedido().filter({ hasText: 'O CORAL' });
  await coral.waitFor({ timeout: 10000 });
  assert.equal(await blocoDasArtes.locator('.cu-fora-item').count(), 0, 'sem o aviso "saiu do texto"');
  assert.doesNotMatch(await blocoDasArtes.innerText(), /saiu do texto|tirar do card|fora do texto/, 'nem a pergunta, nem a etiqueta');
  assert.equal(await coral.locator('.riscado-mao').count(), 0, 'sem riscado');
  await capturar(p, 'revisao-414-saiu-do-texto-sem-marca');

  // #382: Entregue vale como pronto só na leitura: entregar não marca nada no checklist do Trello; a revisão mostra a
  // lista toda riscada, sem a contagem
  const antesDaEntrega = itensDe(card(2)).map((i) => `${i.name}=${i.state}`);
  const contaAntes = (await blocoDasArtes.locator('.ar-conta').innerText()).trim();
  assert.match(contaAntes, /^\d+ de \d+ prontas?$/);
  antes = chamadasAoTrello.length;
  const r = await fetch(`${api}/producoes/etapa`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ producao, etapa: 'entregue' }) });
  assert.equal(r.status, 200, `entregar: ${await r.text()}`);
  assert.deepEqual(itensDe(card(2)).map((i) => `${i.name}=${i.state}`), antesDaEntrega, 'o checklist do Trello fica como estava');
  assert.deepEqual(chamadasAoTrello.slice(antes).filter((c) => c.includes('checkItem')), [], 'nada escrito no checklist');
  await recarregar();
  await p.waitForFunction(() => document.querySelectorAll('.artes-da-revisao [data-parte="pedido"] li').length > 0 && !document.querySelector('.artes-da-revisao .ar-conta'), null, { timeout: 10000 });
  assert.equal(await blocoDasArtes.locator('.ar-cab .cu-conta').count(), 0, 'nem a contagem das partes');
  assert.ok((await lerAberta()).artesDoCard.every((a) => a.feita), 'todas prontas na leitura');
  await capturar(p, 'revisao-382-entregue-sem-contagem');
  // #382: de volta a Produzindo, a contagem real reaparece
  const volta = await fetch(`${api}/producoes/etapa`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ producao, etapa: 'entrada' }) });
  assert.equal(volta.status, 200, `voltar: ${await volta.text()}`);
  await recarregar();
  await p.waitForFunction(() => /^(\d+) de (\d+) prontas?$/.test(document.querySelector('.artes-da-revisao .ar-conta')?.textContent?.trim() ?? ''), null, { timeout: 10000 });
  assert.equal((await blocoDasArtes.locator('.ar-conta').innerText()).trim(), contaAntes, 'a mesma contagem de antes da entrega');
  await capturar(p, 'revisao-382-de-volta-com-a-contagem');
}

/* ---------- #247: a prioridade à mão ---------- */
/** O menu da prioridade (o clique direito no título): os dois itens, com o que vale marcado. */
const menuDaPrioridade = (p) => p.locator('.menu-de-contexto', { has: p.getByRole('menuitemradio', { name: 'Com prioridade' }) });
/** A captura só da janela: a da página inteira muda o tamanho da janela, e o menu de contexto fecha com ela. */
const capturarAJanela = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(300);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`) });
};
/** A largura do marca-texto agora, em % (o background-size dele): a passada anima de 0 a 100. */
const larguraDoGrifo = (l) => l.evaluate((e) => parseFloat(getComputedStyle(e).backgroundSize));
/** Abre as praças recolhidas (o que não cabe) e espera cada uma abrir. */
async function abrirAsPracas(p, pracas, tocar = false) {
  await p.locator('.prod-bloco').first().waitFor();
  for (const praca of pracas) {
    const b = p.locator(`.prod-bloco.recolhido[data-praca="${praca}"]`);
    if (!(await b.count())) continue;
    await (tocar ? b.tap() : b.click());
    await p.locator(`.prod-bloco:not(.recolhido)[data-praca="${praca}"]`).waitFor();
  }
}
/** Segurar o dedo (o toque de verdade, pelo protocolo do Chrome) no meio do elemento por 700 ms. */
async function segurar(p, l) {
  const b = await l.boundingBox();
  const ponto = { x: b.x + Math.min(b.width / 2, 40), y: b.y + b.height / 2 };
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [ponto] });
  await p.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/**
 * A prioridade à mão (#247): só o grifo na claquete (nenhum texto nem pílula), e o clique direito no título abre "Com
 * prioridade" / "Sem prioridade" para quem atribui arte; no toque, segurar o dedo. A mudança vale na hora, com a
 * caixinha do desfazer, e o campo Prioridade do card no Trello recebe a ALTA ou vazio. Nas Produções (o card e o card
 * aberto), na Fila (a agenda) e na revisão; o editor (sem a permissão) não tem o menu.
 */
async function aPrioridadeAMao(navegador, url, db, naPrioridade) {
  const ID = 'roteiro-festa-e2e';
  // a Lia (Produtor) atribui arte e muda a prioridade; o Edu é Editor
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  // o Roteiro da Festa é da Lia e já foi para o Trello (a agenda da Fila); começa sem ajuste à mão
  db.prepare("UPDATE roteiros SET dono_email = ?, dono_nome = 'Lia Moraes' WHERE id = ?").run(LIA, ID);
  db.prepare("UPDATE envios SET estado = 'enviado' WHERE roteiro_id = ?").run(ID);
  db.prepare('UPDATE producoes SET prioridade_a_mao = NULL').run();
  db.prepare('DELETE FROM prioridades_a_mao').run();
  const novela = () => db.prepare("SELECT id, prioridade_a_mao FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get();

  // ---- as Produções, no computador: o card e o card aberto
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await abrirAsPracas(p, ['G5', 'SP']);
    const titulo = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete .grifo-prioridade');
    await titulo.scrollIntoViewIfNeeded();
    assert.equal(await titulo.getAttribute('data-prioridade'), 'sem', 'Produções: a Novela começa sem prioridade');
    assert.equal(await cardDe(p, 'Festa na Praça').locator('.grifo-prioridade[data-prioridade="com"] .marca-texto').count(), 1, 'Produções: a Festa (ALTA na produção da arte) tem o grifo');
    assert.equal(await p.locator('.prio-nota, .cu-prioridade').count(), 0, 'Produções: nenhum texto de prioridade');
    assert.equal(await p.locator('.prod-claquete[title*="prioridade" i]').count(), 0, 'Produções: nem na dica');
    await titulo.click({ button: 'right' });
    const menu = menuDaPrioridade(p);
    await menu.waitFor();
    assert.equal(await menu.getByRole('menuitemradio', { name: 'Sem prioridade' }).getAttribute('aria-checked'), 'true', 'Produções: o que vale vem marcado');
    // a opção "Com prioridade" vem grifada no próprio menu, com a sirene
    assert.equal(await menu.getByRole('menuitemradio', { name: 'Com prioridade' }).locator('.menu-texto .marca-texto').count(), 1, 'menu: "Com prioridade" grifada');
    const caminhoDoIcone = await menu.getByRole('menuitemradio', { name: 'Com prioridade' }).locator('svg path').getAttribute('d');
    assert.match(caminhoDoIcone ?? '', /^M7 18v-5a5 5 0 0 1 10 0v5/, 'menu: a sirene no "Com prioridade"');
    await capturarAJanela(p, 'prioridade-producoes-menu');
    await menu.getByRole('menuitemradio', { name: 'Com prioridade' }).click();
    // a passada: o marca-texto aparece estreito e se desenha da esquerda para a direita até a largura toda
    const grifo = titulo.locator('.marca-texto.passando');
    await grifo.waitFor();
    const comeco = await larguraDoGrifo(grifo);
    assert.ok(comeco < 60, `ligar: a passada começa estreita (${comeco}%)`);
    await p.waitForFunction((e) => parseFloat(getComputedStyle(e).backgroundSize) >= 99.9, await grifo.elementHandle(), { timeout: 3000 });
    await p.locator('.desfazer', { hasText: 'Com prioridade' }).waitFor();
    for (let i = 0; i < 50 && !naPrioridade.length; i++) await p.waitForTimeout(100);
    assert.deepEqual(naPrioridade.at(-1), { metodo: 'PUT', caminho: `/cards/${card(4)}/customField/campoPrioE2e/item`, corpo: { idValue: 'opcaoAltaE2e' } }, 'Produções: o campo Prioridade do card recebe a ALTA');
    assert.equal(JSON.parse(novela().prioridade_a_mao).com, true, 'Produções: o ajuste à mão guardado');
    await capturar(p, 'prioridade-producoes-com');
    // o desfazer volta: sem o grifo e o campo vazio no Trello
    await p.locator('.desfazer .desfazer-botao').click();
    // desligar apaga ao contrário (a fase "apagando") e só então o marca-texto sai
    await titulo.locator('.marca-texto.apagando').waitFor({ timeout: 3000 });
    await titulo.and(p.locator('[data-prioridade="sem"]')).waitFor();
    await titulo.locator('.marca-texto').waitFor({ state: 'detached', timeout: 3000 });
    for (let i = 0; i < 50 && naPrioridade.at(-1)?.corpo?.idValue !== ''; i++) await p.waitForTimeout(100);
    assert.deepEqual(naPrioridade.at(-1).corpo, { idValue: '', value: '' }, 'Produções: o desfazer deixa o campo vazio');
    // o card aberto: sem a pílula, o grifo no título e o mesmo menu
    await cardDe(p, 'Novela Sinfonia').locator('.prod-claquete').click();
    const painel = p.getByRole('dialog');
    await painel.locator('.cu-titulo-linha').first().waitFor();
    assert.equal(await painel.locator('.cu-prioridade, .prio-nota').count(), 0, 'card aberto: sem a pílula da prioridade');
    const doCard = painel.locator('.cu-titulo-h .grifo-prioridade');
    await doCard.click({ button: 'right' });
    await menuDaPrioridade(p).getByRole('menuitemradio', { name: 'Com prioridade' }).click();
    await doCard.locator('.marca-texto').waitFor();
    // a mesma claquete atrás do card aberto também ganha o grifo
    await titulo.locator('.marca-texto').waitFor({ state: 'attached' });
    // e o clique direito não abriu o campo do apelido
    assert.equal(await painel.locator('.cu-titulo-campo').count(), 0, 'card aberto: o clique direito não abre o apelido');
    await capturar(p, 'prioridade-card-aberto');
    assert.deepEqual(erros, [], 'as Produções: erros na página');
    await ctx.close();
  }

  // ---- ao abrir a tela, as grifadas passam uma vez, em cascata curta; com o movimento reduzido, aparecem direto
  {
    db.prepare("UPDATE producoes SET prioridade = 'ALTA' WHERE claquete LIKE 'Show da Noite%' OR claquete LIKE 'Jogo Final%'").run();
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await abrirAsPracas(p, ['G5', 'SP']);
    const grifadas = p.locator('.prod-claquete .marca-texto');
    await grifadas.nth(2).waitFor();
    const atrasos = await grifadas.evaluateAll((l) => l.map((e) => getComputedStyle(e).animationDelay));
    assert.ok(new Set(atrasos).size > 1, `abrir: em cascata (${atrasos.join(', ')})`);
    assert.ok(atrasos.every((a) => parseFloat(a) <= 0.6), `abrir: a cascata é curta (${atrasos.join(', ')})`);
    // a tela relida (a cada minuto) não passa de novo
    await p.waitForTimeout(1200);
    await p.evaluate(() => window.dispatchEvent(new Event('focus')));
    await p.waitForTimeout(600);
    assert.equal(await p.locator('.prod-claquete .marca-texto.passando').evaluateAll((l) => l.filter((e) => e.getAnimations().some((a) => a.playState === 'running')).length), 0, 'reler: nada passa de novo');
    await capturar(p, 'prioridade-cascata');
    assert.deepEqual(erros, [], 'a cascata: erros na página');
    await ctx.close();
    const lento = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, reducedMotion: 'reduce' });
    await abrirAsPracas(lento.p, ['G5', 'SP']);
    const g = lento.p.locator('.prod-claquete .marca-texto').first();
    await g.waitFor();
    assert.equal(await larguraDoGrifo(g), 100, 'movimento reduzido: o grifo aparece direto');
    await lento.ctx.close();
    db.prepare("UPDATE producoes SET prioridade = NULL WHERE claquete LIKE 'Show da Noite%' OR claquete LIKE 'Jogo Final%'").run();
  }

  // ---- o vídeo curto do grifo (VIDEO=pasta): abrir em cascata, ligar e desligar à mão
  if (VIDEO) {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1100, height: 640 }, recordVideo: { dir: join(VIDEO, 'grifo'), size: { width: 1100, height: 640 } } });
    await abrirAsPracas(p, ['G5', 'SP']);
    await p.waitForTimeout(1200);
    const titulo = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete .grifo-prioridade');
    for (const opcao of ['Sem prioridade', 'Com prioridade']) {
      await titulo.click({ button: 'right' });
      await p.waitForTimeout(500);
      await menuDaPrioridade(p).getByRole('menuitemradio', { name: opcao }).click();
      await p.waitForTimeout(1300);
    }
    await ctx.close();
  }

  // ---- no celular: segurar o dedo no título abre o mesmo menu (e não abre o card)
  {
    const { ctx, p, erros } = await abrir(navegador, url, devices['iPhone 13']);
    await abrirAsPracas(p, ['G5'], true);
    const titulo = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete .grifo-prioridade');
    await titulo.scrollIntoViewIfNeeded();
    await titulo.locator('.marca-texto').waitFor();
    await segurar(p, titulo);
    const menu = menuDaPrioridade(p);
    await menu.waitFor({ timeout: 5000 });
    assert.equal(await p.getByRole('dialog').count(), 0, 'celular: segurar não abre o card');
    await capturarAJanela(p, 'prioridade-celular-segurar');
    await menu.getByRole('menuitemradio', { name: 'Sem prioridade' }).tap();
    await titulo.and(p.locator('[data-prioridade="sem"]')).waitFor();
    // (a tela muda na hora; o servidor grava logo depois)
    for (let i = 0; i < 30 && JSON.parse(novela().prioridade_a_mao).com !== false; i++) await p.waitForTimeout(100);
    assert.equal(JSON.parse(novela().prioridade_a_mao).com, false, 'celular: tirou a prioridade');
    assert.deepEqual(erros, [], 'o celular: erros na página');
    await ctx.close();
  }

  // ---- quem não tem a permissão (o Editor): o grifo sem o menu
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: EDU });
    await abrirAsPracas(p, ['G5', 'SP']);
    const titulo = cardDe(p, 'Festa na Praça').locator('.prod-claquete .grifo-prioridade');
    await titulo.waitFor();
    assert.equal(await titulo.evaluate((e) => e.classList.contains('pode-mudar')), false, 'Editor: o título sem o menu');
    await titulo.click({ button: 'right' });
    await p.waitForTimeout(300);
    assert.equal(await menuDaPrioridade(p).count(), 0, 'Editor: o clique direito não abre o menu da prioridade');
    assert.deepEqual(erros, [], 'o Editor: erros na página');
    await ctx.close();
  }

  // ---- a Fila: o card da agenda (o Roteiro), com o apelido no mesmo menu
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer');
    // #379: a Agenda da fila é a sanfona da semana; o dia fechado só tem os minicards de ver. O dia da Festa abre antes,
    // pelo cabeçalho (o dia dela pelo minicard; sem ele à vista, o da claquete)
    await p.locator('.secao-trello .sanfona').waitFor({ timeout: 30000 });
    await p.waitForTimeout(600);
    const diaDaFesta = (await p.locator(`.secao-trello [data-card="${ID}"], .secao-trello [data-mini="${ID}"]`).first().evaluate((e) => e.closest('[data-dia]')?.dataset.dia ?? null).catch(() => null)) ?? new Date(agora + 3 * DIA).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const cabDaFesta = p.locator(`.secao-trello .sanfona-celula[data-dia="${diaDaFesta}"], .secao-trello .sanfona-dia[data-dia="${diaDaFesta}"]:not(.aberto) > .sanfona-cab`).first();
    if (await cabDaFesta.count()) await cabDaFesta.click();
    const doCard = p.locator(`.card-semana[data-card="${ID}"] .card-semana-claquete .grifo-prioridade`);
    await doCard.waitFor({ timeout: 30000 });
    assert.equal(await doCard.getAttribute('data-prioridade'), 'sem', 'Fila: a Festa começa sem prioridade (fora da lista do e-mail)');
    await doCard.click({ button: 'right' });
    const menu = menuDaPrioridade(p);
    await menu.waitFor();
    assert.equal(await menu.getByRole('menuitem', { name: /apelido/ }).count(), 1, 'Fila: o apelido no mesmo menu');
    await capturarAJanela(p, 'prioridade-fila-menu');
    await menu.getByRole('menuitemradio', { name: 'Com prioridade' }).click();
    await doCard.locator('.marca-texto').waitFor();
    // o andamento (o que a Fila relê e conta no "N prioridades") já diz que a Festa tem prioridade
    const andamento = await p.evaluate(async () => (await fetch('/api/andamento')).json());
    assert.equal(andamento[ID]?.prioridade, true, 'Fila: o andamento traz o ajuste à mão');
    assert.equal(await p.locator('.card-semana .prio-nota, .ficha .prio-nota, .cu-prioridade').count(), 0, 'Fila: nenhum texto de prioridade no card');
    await capturar(p, 'prioridade-fila-com');
    assert.deepEqual(erros, [], 'a Fila: erros na página');
    await ctx.close();
  }

  // ---- a revisão: o grifo no título do topo (o ajuste da Fila vale aqui) e o mesmo menu
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, `#/r/${ID}`);
    const titulo = p.locator('.topo .trilha .grifo-prioridade');
    await titulo.locator('.marca-texto').waitFor({ timeout: 30000 });
    assert.equal(await p.locator('.prio-nota').count(), 0, 'revisão: sem a palavra na claquete preta');
    await capturar(p, 'prioridade-revisao-com');
    await titulo.click({ button: 'right' });
    await menuDaPrioridade(p).getByRole('menuitemradio', { name: 'Sem prioridade' }).click();
    await titulo.and(p.locator('[data-prioridade="sem"]')).waitFor();
    await p.locator('.desfazer', { hasText: 'Sem prioridade' }).waitFor();
    assert.equal(await p.locator('.cu-titulo-campo').count(), 0, 'revisão: o clique direito não abre o apelido');
    await capturar(p, 'prioridade-revisao-sem');
    assert.deepEqual(erros, [], 'a revisão: erros na página');
    await ctx.close();
  }
  console.log('ok: a prioridade à mão (#247)');
}

/**
 * #249, os caminhos do card editáveis, só neste card; #254, os ícones no canto, a subpasta por /nome + Enter e nada que
 * vaze. A designer (a Lia) edita a saída da arte da Festa pelo lápis (o campo de caminho, com os tokens), vê "ajustado à
 * mão", desfaz pela caixinha, edita de novo e põe duas subpastas pelo campo só (`/SERVIÇO` e `/{ano}/CRÉDITOS`, com o
 * nome da pasta no rótulo), cada uma com o seu copiar; tira uma e desfaz; um caminho longo sem separador quebra dentro
 * do cartão; volta a saída ao da atração; a linha do tempo conta. A atração não muda. O editor (o Edu) vê o ajuste só
 * para ler: sem o lápis, sem o tirar, sem o campo. No claro e no escuro, no computador e no celular, com as capturas.
 */
async function osCaminhosEditaveis(navegador, url, db) {
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  db.prepare("UPDATE producoes SET atracao = 'Festa na Praça', caminhos_a_mao = NULL WHERE claquete LIKE 'Festa na Praça%'").run();
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  const ano = String(new Date().getFullYear());
  const unhas = (painel) => painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  /** As partes de caminho que passam da borda do cartão delas (#254): vazio é o certo. */
  const vazamentos = (secao) => secao.evaluate((raiz) => [...raiz.querySelectorAll('.cda-caminho, .cdc-subpasta')].flatMap((c) => { const b = c.getBoundingClientRect(); return [...c.querySelectorAll('.cdc-linha .cdc-parte, .cdc-texto, .cdc-acoes, .cdc-subpasta-nome')].filter((x) => { const r = x.getBoundingClientRect(); return r.right > b.right + 0.5 || r.left < b.left - 0.5; }).map((x) => `${c.dataset.caminho}: ${x.textContent.slice(0, 40)}`).concat(c.scrollWidth > c.clientWidth + 1 ? [`${c.dataset.caminho}: rola de lado`] : []); }));
  const abrirOsCaminhos = async (p, opcoes = {}) => {
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    await p.locator('.prod-bloco').first().waitFor();
    if (await sp.count()) await sp.click();
    await festa.scrollIntoViewIfNeeded();
    await (opcoes.tocar ? festa.tap() : festa.click());
    const painel = p.getByRole('dialog');
    await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    const secao = painel.locator('.cu-secao[data-secao="caminhos"]');
    if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
    await secao.locator('.cu-dobra:not(.fechada)').waitFor();
    await secao.scrollIntoViewIfNeeded();
    return { painel, secao };
  };
  const umaLinhaGeral = (cartao) => cartao.locator('.cdc-linha').evaluate((l) => {
    const alturas = new Set([...l.querySelectorAll('.cdc-parte, .cdc-reticencias')].map((e) => Math.round(e.getBoundingClientRect().top)));
    return { linhas: alturas.size, comeca: l.textContent.trim().startsWith('…'), ultima: l.querySelector('.cdc-parte:last-child')?.textContent.replace(/^[\\/]/, '').trim() ?? '' };
  });
  /** Os ícones de todo cartão de caminho na quina, na linha do rótulo (#254). */
  const naQuinaGeral = (secao) => secao.evaluate((raiz) => [...raiz.querySelectorAll('.cdc-caminho')].every((c) => { const b = c.getBoundingClientRect(); const q = c.querySelector('.cdc-cabeca .cdc-acoes')?.getBoundingClientRect(); const r = c.querySelector('.cdc-cabeca .cda-rotulo').getBoundingClientRect(); return !q || (b.right - q.right < 14 && q.top - b.top < 16 && Math.abs(q.top + q.height / 2 - (r.top + r.height / 2)) < 6); }));
  const ajusteAgora = (p) => p.evaluate(async (id) => (await (await fetch(`/api/producoes/aberta?producao=${id}`)).json()).ajusteDosCaminhos, festaId);
  const saidaDaAtracao = '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTA NA PRAÇA';
  const especial = '\\\\arte-ficticia\\PROMO\\ESPECIAIS\\FESTA NA PRACA';
  {
    const { ctx, p, erros, aoTrello } = await abrir(navegador, url, { viewport: { width: 1440, height: 1000 } }, '#/designer/producoes', { email: LIA });
    const { painel, secao } = await abrirOsCaminhos(p);
    const saida = secao.locator('.cda-saida:not(.cdc-sub)');
    assert.equal((await saida.locator('.cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), saidaDaAtracao.replace(/\s/g, ''));
    // #254: o lápis e o copiar são só ícones, fixos na quina de cima à direita, na linha do rótulo; não se expandem
    const acoes = saida.locator('.cdc-cabeca .cdc-acoes');
    const nomes = await acoes.locator('button').evaluateAll((l) => l.map((b) => [b.getAttribute('aria-label'), b.getAttribute('title')]));
    assert.equal(nomes.length, 2);
    assert.match(nomes[0][0], /^Editar o caminho: Saída da arte/);
    assert.match(nomes[1][0], /^Copiar o caminho da saída da arte/);
    assert.ok(nomes.every(([a, t]) => a && t), 'o nome no aria-label e no title');
    const naQuina = async (cartao) => {
      const [c, q, r] = await Promise.all([cartao.boundingBox(), cartao.locator('.cdc-cabeca .cdc-acoes').boundingBox(), cartao.locator('.cdc-cabeca .cda-rotulo').boundingBox()]);
      return c.x + c.width - (q.x + q.width) < 14 && q.y - c.y < 16 && Math.abs(q.y + q.height / 2 - (r.y + r.height / 2)) < 6;
    };
    assert.ok(await naQuina(saida), 'os ícones na quina, na linha do rótulo');
    const copiar = saida.locator('.copiar-caminho-icone');
    const antes = (await copiar.boundingBox()).width;
    await copiar.hover();
    await p.waitForTimeout(400);
    assert.equal((await copiar.boundingBox()).width, antes, 'o copiar não se expande no hover');
    assert.ok(antes <= 30, `só o ícone (${antes}px)`);
    // o ícone centralizado no botão
    const [bb, ib] = await Promise.all([copiar.boundingBox(), copiar.locator('svg').boundingBox()]);
    assert.ok(Math.abs(bb.x + bb.width / 2 - (ib.x + ib.width / 2)) < 1 && Math.abs(bb.y + bb.height / 2 - (ib.y + ib.height / 2)) < 1, 'o ícone no centro do botão');
    // editar a saída: o campo de caminho no lugar, com os tokens em pílulas
    await saida.locator('.cdc-editar').click();
    const campo = secao.getByRole('combobox', { name: 'O caminho: Saída da arte' });
    await campo.waitFor();
    assert.equal(await campo.inputValue(), saidaDaAtracao, 'o campo começa com o caminho da atração');
    // o Esc desiste, sem gravar e sem fechar o card
    await campo.fill('Z:\\NADA');
    await p.keyboard.press('Escape');
    await campo.waitFor({ state: 'detached' });
    assert.ok(await painel.isVisible(), 'o Esc no campo não fecha o card');
    assert.equal(await saida.getAttribute('data-ajustado'), null, 'desistir não ajusta');
    await saida.locator('.cdc-editar').click();
    await campo.fill('\\\\arte-ficticia\\PROMO\\ESPECIAIS\\{atracao}');
    await secao.locator('.campo-caminho .pilula-token', { hasText: '{atracao}' }).waitFor();
    await capturarOCard(p, '254b-01-editando-a-saida');
    await p.keyboard.press('Enter');
    await secao.locator('.cda-saida[data-ajustado]').waitFor();
    assert.equal((await saida.locator('.cdc-texto').getAttribute('aria-label')).replace(/\s/g, ''), especial.replace(/\s/g, ''), 'o token trocado pela atração');
    // o desfazer volta ao de antes. #411: logo depois da mudança, enquanto a caixinha está à vista (ela fecha em 8 s;
    // com as conferências de antes no meio e a máquina carregada, fechava antes do clique)
    await p.locator('.desfazer', { hasText: 'A saída da arte mudou só neste card' }).waitFor();
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await secao.locator('.cda-saida:not(.cdc-sub):not([data-ajustado])').waitFor();
    for (let i = 0; i < 50 && (await ajusteAgora(p)) !== null; i++) await p.waitForTimeout(100);
    assert.equal(await ajusteAgora(p), null, 'o desfazer tirou o ajuste');
    // de novo
    await saida.locator('.cdc-editar').click();
    await campo.fill('\\\\arte-ficticia\\PROMO\\ESPECIAIS\\{atracao}');
    await p.keyboard.press('Enter');
    await secao.locator('.cda-saida[data-ajustado]').waitFor();
    // #254: nada de etiqueta no cartão ("ajustado à mão", "só no Mac"): só o título e os ícones na quina; o "voltar ao
    // da atração" aparece no modo de edição, só no caminho ajustado
    assert.equal(await secao.locator('.cdc-ajustado, .cda-so').count(), 0, 'nenhuma etiqueta nos cartões');
    assert.ok(await naQuina(saida), 'os ícones na quina');
    await saida.locator('.cdc-editar').click();
    await saida.getByRole('button', { name: 'voltar ao da atração' }).waitFor();
    await p.keyboard.press('Escape');
    await campo.waitFor({ state: 'detached' });
    assert.equal(await secao.locator('.cda-base').getByRole('button', { name: 'voltar ao da atração' }).count(), 0, 'o caminho que não foi ajustado não tem o voltar');
    await secao.locator('.cda-base .cdc-editar').click();
    await secao.getByRole('combobox', { name: /O caminho: Bases/ }).waitFor();
    assert.equal(await secao.locator('.cda-base').getByRole('button', { name: 'voltar ao da atração' }).count(), 0, 'nem na edição');
    await p.keyboard.press('Escape');
    await capturarOCard(p, '254b-02-ajustado-icones-na-quina');
    // as duas subpastas pelo campo só: /nome e Enter
    const nova = secao.getByRole('combobox', { name: 'A subpasta nova' });
    const subs = secao.locator('[data-caminho="subpasta"]');
    const caminhoDe = async (l) => (await l.locator('.cdc-subpasta-nome').getAttribute('title')).replace(/\s/g, '');
    // #349: nenhum campo de subpasta vazio pronto (nem o título da lista vazia); #408: o "+" logo depois do rótulo "Saída
    // da arte", dentro do campo, abre o campo, já com o foco; o Esc fecha só o campo, sem fechar o card
    assert.equal(await nova.count(), 0, 'nenhum campo de subpasta vazio');
    assert.equal(await secao.locator('.cdc-subpastas-titulo').count(), 0, 'sem o título da lista vazia');
    const maisSubpasta = secao.locator('.cda-saida .cda-rotulo').getByRole('button', { name: 'Incluir uma subpasta da saída (só neste card)' });
    assert.equal(await secao.getByRole('button', { name: '+ subpasta' }).count(), 0, '#408: sem o "+ subpasta" embaixo');
    // #408: o lápis e o copiar no campo da saída têm o hover da família do campo (o --ultra), nunca o preto
    const lapis = secao.locator('.cda-saida .cdc-editar');
    await lapis.hover();
    await p.waitForTimeout(250);
    const noHover = await lapis.evaluate((b) => ({ cor: getComputedStyle(b).color, fundo: getComputedStyle(b).backgroundColor, rotulo: getComputedStyle(b.closest('.cda-saida').querySelector('.cda-rotulo')).color }));
    assert.equal(noHover.cor, noHover.rotulo, `o lápis no hover na cor do rótulo da saída (${JSON.stringify(noHover)})`);
    await p.mouse.move(0, 0);
    await maisSubpasta.click();
    await nova.waitFor();
    assert.ok(await nova.evaluate((e) => e === document.activeElement), 'o campo abre com o foco');
    await p.keyboard.press('Escape');
    await nova.waitFor({ state: 'detached' });
    assert.ok(await painel.isVisible(), 'o Esc no campo da subpasta não fecha o card');
    await maisSubpasta.click();
    await nova.fill('/SERVIÇO');
    await nova.press('Enter');
    await subs.first().waitFor();
    assert.equal(await nova.inputValue(), '', 'o campo fica vazio para a próxima');
    await nova.fill('/{ano}/CRÉDITOS');
    await nova.press('Enter');
    await subs.nth(1).waitFor();
    assert.deepEqual(await subs.evaluateAll((l) => l.map((e) => e.dataset.rotulo)), ['SERVIÇO', 'CRÉDITOS'], 'o rótulo é o nome da pasta');
    // #254: a listinha: o nome, sem cartão e sem o caminho inteiro à vista (ele fica no title)
    assert.deepEqual(await textos(subs.locator('.cdc-subpasta-nome')), ['SERVIÇO', 'CRÉDITOS']);
    assert.equal(await subs.locator('.cdc-texto, .cda-caminho').count(), 0, 'nada de cartão nem do caminho inteiro');
    assert.equal(await caminhoDe(subs.nth(0)), `${especial}\\SERVIÇO`.replace(/\s/g, ''));
    assert.equal(await caminhoDe(subs.nth(1)), `${especial}\\${ano}\\CRÉDITOS`.replace(/\s/g, ''), 'o token na subpasta');
    for (const k of [0, 1]) assert.deepEqual(await subs.nth(k).locator('.cdc-acoes button').evaluateAll((l) => l.map((b) => b.getAttribute('aria-label').split(' ')[0])), ['Renomear', 'Copiar', 'Tirar'], 'renomear, copiar e tirar, à direita');
    await secao.getByRole('button', { name: 'voltar às da atração' }).waitFor();
    // a saída solta: só o último nome, o caminho inteiro no title
    await nova.fill('\\\\outro-ficticio\\SOCIAL\\REDES');
    await nova.press('Enter');
    await subs.nth(2).waitFor();
    assert.equal((await subs.nth(2).locator('.cdc-subpasta-nome').textContent()).trim(), 'REDES · solta');
    assert.equal(await caminhoDe(subs.nth(2)), '\\\\outro-ficticio\\SOCIAL\\REDES');
    await capturarOCard(p, '254b-03-subpastas-em-lista');
    // renomear: o campo de caminho no lugar do nome
    await subs.nth(1).locator('.cdc-editar').click();
    const renomear = secao.getByRole('combobox', { name: 'Renomear a subpasta CRÉDITOS' });
    assert.equal(await renomear.inputValue(), '/{ano}/CRÉDITOS');
    await renomear.fill('/{ano}/CRÉDITOS FINAIS');
    await renomear.press('Enter');
    await secao.locator('[data-rotulo="CRÉDITOS FINAIS"]').waitFor();
    // tirar tem o desfazer; #261, as vagas: a subpasta tirada fecha o espaço aos poucos e a que volta abre, e o campo de
    // baixo não pula
    await p.waitForTimeout(400);
    const tirou = await movimentoDaVaga(p, {
      item: '[data-caminho="subpasta"][data-rotulo="REDES"]',
      vizinho: '.cda-projeto',
      acao: () => secao.locator('[data-rotulo="REDES"] .cdc-tirar').click(),
      filmar: GRAVACOES ? join(GRAVACOES, 'card-subpasta-tirar') : '',
    });
    assert.deepEqual(vagaSemSalto(tirou), [], '#261, a subpasta tirada');
    await secao.locator('[data-rotulo="REDES"]').waitFor({ state: 'detached' });
    const voltou = await movimentoDaVaga(p, {
      item: '[data-caminho="subpasta"][data-rotulo="REDES"]',
      vizinho: '.cda-projeto',
      acao: () => p.locator('.desfazer', { hasText: 'As subpastas da saída mudaram' }).getByRole('button', { name: 'Desfazer' }).click(),
      filmar: GRAVACOES ? join(GRAVACOES, 'card-subpasta-desfazer') : '',
    });
    assert.deepEqual(vagaSemSalto(voltou), [], '#261, a subpasta que volta pelo desfazer');
    await secao.locator('[data-rotulo="REDES"]').waitFor();
    await secao.locator('[data-rotulo="REDES"] .cdc-tirar').click();
    await secao.locator('[data-rotulo="REDES"]').waitFor({ state: 'detached' });
    for (let i = 0; i < 50 && ((await ajusteAgora(p))?.subpastas ?? []).length !== 2; i++) await p.waitForTimeout(100);
    assert.deepEqual(((await ajusteAgora(p))?.subpastas ?? []).map((x) => x.rotulo), ['SERVIÇO', 'CRÉDITOS FINAIS']);
    assert.deepEqual(await vazamentos(secao), [], 'nada vaza');
    await capturarOCard(p, '254b-04-duas-subpastas');
    // um caminho longo, sem separador (o "cdesign_…" do usuário), quebra dentro do cartão
    await saida.locator('.cdc-editar').click();
    await campo.fill('/Volumes/EDIT_IN_PLACE/PROMO/cdesign_promocional_longo_sem_separador_nenhum_0123456789_abcdefghijklmnopqrstuvwxyz/{atracao}');
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.querySelector('.cda-saida .cdc-texto')?.getAttribute('aria-label')?.includes('cdesign_'));
    assert.deepEqual(await vazamentos(secao), [], 'o caminho longo não vaza');
    // #254: numa linha só, truncado no início ("… \ …"), com a última parte à vista
    const umaLinha = async (cartao) => cartao.locator('.cdc-linha').evaluate((l) => {
      const alturas = new Set([...l.querySelectorAll('.cdc-parte, .cdc-reticencias')].map((e) => Math.round(e.getBoundingClientRect().top)));
      return { linhas: alturas.size, comeca: l.textContent.trim().startsWith('…'), ultima: l.querySelector('.cdc-parte:last-child')?.textContent.replace(/^[\\/]/, '').trim() ?? '' };
    });
    const linha = await umaLinha(saida);
    assert.deepEqual(linha, { linhas: 1, comeca: true, ultima: 'FESTA NA PRACA' }, `uma linha, com o "…" e a última parte (${JSON.stringify(linha)})`);
    assert.ok((await saida.locator('.cdc-texto').getAttribute('title')).includes('cdesign_promocional_longo'), 'o caminho inteiro no title');
    // no lápis, o caminho inteiro
    await saida.locator('.cdc-editar').click();
    assert.ok((await campo.inputValue()).includes('cdesign_promocional_longo_sem_separador'), 'o lápis mostra o caminho inteiro');
    await p.keyboard.press('Escape');
    await campo.waitFor({ state: 'detached' });
    assert.ok(await naQuina(saida), 'com "só no Mac" e "ajustado à mão", os ícones continuam na quina');
    await capturarOCard(p, '254b-05-caminho-longo');
    // voltar a saída ao da atração, pelo lápis (o modo de edição), com o desfazer: as subpastas seguem, agora embaixo da
    // base da atração
    const voltarAoDaAtracao = async () => {
      await saida.locator('.cdc-editar').click();
      await saida.getByRole('button', { name: 'voltar ao da atração' }).click();
      await secao.locator('.cda-saida:not(.cdc-sub):not([data-ajustado])').waitFor();
    };
    await voltarAoDaAtracao();
    await p.locator('.desfazer', { hasText: 'A saída da arte voltou ao da atração' }).getByRole('button', { name: 'Desfazer' }).click();
    await secao.locator('.cda-saida[data-ajustado]').waitFor();
    // #261, as vagas: com a linha do tempo aberta, o que acontece entra no topo (#295) abrindo a vaga (sem vizinho: o lápis da
    // saída, que a ação abre e fecha, também mexe no que vem embaixo)
    await abrirOTempo(painel);
    // #397: o voltar, o desfazer e o voltar de novo são da própria pessoa (só o eco do Trello se junta): o segundo
    // "voltou ao da atração" entra como um item novo
    await p.waitForTimeout(400);
    // o item novo é o de chave (data-card) que não estava lá: marcado a cada quadro, mesmo se a lista for redesenhada
    await p.evaluate(() => {
      const conhecidos = new Set([...document.querySelectorAll('.cu-tempo-item')].map((e) => e.dataset.card));
      const marcar = () => {
        for (const e of document.querySelectorAll('.cu-tempo-item:not([data-novo])')) if (!conhecidos.has(e.dataset.card)) e.setAttribute('data-novo', '');
        if (!window.__pararDeMarcar) requestAnimationFrame(marcar);
      };
      window.__pararDeMarcar = false;
      requestAnimationFrame(marcar);
    });
    const noTempo = await movimentoDaVaga(p, {
      item: '.cu-tempo-item[data-novo]',
      acao: voltarAoDaAtracao,
      ms: 1500,
      filmar: GRAVACOES ? join(GRAVACOES, 'card-linha-do-tempo') : '',
    });
    await p.evaluate(() => (window.__pararDeMarcar = true));
    assert.deepEqual(vagaSemSalto(noTempo), [], '#261, o item novo da linha do tempo');
    await p.waitForFunction(() => document.querySelector('[data-caminho="subpasta"] .cdc-subpasta-nome')?.title?.replace(/\s/g, '').includes('OUTPUT'));
    assert.equal(await caminhoDe(subs.nth(0)), `${saidaDaAtracao}\\SERVIÇO`.replace(/\s/g, ''));
    // a linha do tempo conta
    await abrirOTempo(painel);
    assert.match((await frasesDoTempo(painel)).join('\n'), /Lia Moraes ajustou as subpastas da saída deste card/);
    assert.match((await frasesDoTempo(painel)).join('\n'), /Lia Moraes voltou a saída da arte ao da atração/);
    // #397: a ação repetida da própria pessoa aparece toda: o desfazer do primeiro ajuste, o voltar e o voltar de novo
    // (depois do desfazer, com o mesmo antes) são três "voltou"; com a regra de antes, o segundo voltar sumia
    const voltas = (await frasesDoTempo(painel)).join('\n').match(/Lia Moraes voltou a saída da arte ao da atração/g) ?? [];
    assert.equal(voltas.length, 3, '#397: os três "voltou ao da atração" na linha do tempo');
    await painel.getByRole('button', { name: 'Linha do tempo' }).click();
    // só neste card: a atração não ganhou subpastas, e o ajuste está na Produção
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM subpastas_da_saida').get().n, 0, 'a atração não muda');
    assert.deepEqual(JSON.parse(db.prepare('SELECT caminhos_a_mao FROM producoes WHERE id = ?').get(festaId).caminhos_a_mao).subpastas.map((x) => x.rotulo), ['SERVIÇO', 'CRÉDITOS FINAIS']);
    assert.deepEqual(await unhas(painel), [], 'nada de unha');
    assert.deepEqual(await checksVerdes(p), [], 'nada de check verde');
    assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], 'nada de check verde · sem letra à mão nem texto torto (#262)');
    assert.deepEqual(await rolagemNosCantos(p), [], 'nenhuma barra por cima de um canto arredondado');
    assert.deepEqual(aoTrello, [], 'nada vai ao Trello pelo navegador');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  // as duas visões do mesmo card (#254: o card é o que designers e editores mais usam), a designer (a Lia) e o editor
  // (o Edu), no computador e no celular, no claro e no escuro: as subpastas cabem, nada vaza, os ícones na quina; o
  // editor só lê (sem o lápis, sem o tirar, sem o campo, sem o projeto)
  // a saída com o caminho longo (o "cdesign_…" do usuário): numa linha só, truncada no início, nas duas visões
  {
    const agora = JSON.parse(db.prepare('SELECT caminhos_a_mao FROM producoes WHERE id = ?').get(festaId).caminhos_a_mao);
    db.prepare('UPDATE producoes SET caminhos_a_mao = ? WHERE id = ?').run(JSON.stringify({ ...agora, saida: '/Volumes/EDIT_IN_PLACE/PROMO/cdesign_promocional_longo_sem_separador_nenhum_0123456789_abcdefghijklmnopqrstuvwxyz/{atracao}' }), festaId);
  }
  for (const visao of ['designer', 'editor'])
    for (const [tela, base] of [['computador', { viewport: { width: 1440, height: 1000 } }], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${visao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const { ctx, p, erros } = await abrir(navegador, url, { ...base, colorScheme: tema }, '#/designer/producoes', { email: visao === 'designer' ? LIA : EDU });
        const { secao } = await abrirOsCaminhos(p, { tocar: tela === 'celular' });
        await secao.locator('[data-caminho="subpasta"]').nth(1).waitFor();
        if (tela === 'celular') await semRolagemDeLado(p, `#254 no ${nome}`);
        assert.deepEqual(await vazamentos(secao), [], `${nome}: nada vaza`);
        assert.ok(await naQuinaGeral(secao), `${nome}: os ícones na quina`);
        assert.equal(await secao.locator('.cdc-ajustado, .cda-so').count(), 0, `${nome}: nenhuma etiqueta`);
        const longa = await umaLinhaGeral(secao.locator('.cda-saida'));
        assert.deepEqual(longa, { linhas: 1, comeca: true, ultima: 'FESTA NA PRACA' }, `${nome}: o caminho longo numa linha, com o "…" e a última parte`);
        // os ícones centralizados nos botões
        const fora = await secao.evaluate((raiz) => [...raiz.querySelectorAll('.cdc-acao')].filter((b) => { const r = b.getBoundingClientRect(); const i = b.querySelector('svg').getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - (i.left + i.width / 2)) > 1 || Math.abs(r.top + r.height / 2 - (i.top + i.height / 2)) > 1; }).length);
        assert.equal(fora, 0, `${nome}: os ícones no centro dos botões`);
        // os ícones das subpastas terminam na mesma coluna dos ícones dos cartões
        const direitas = await secao.evaluate((raiz) => [...raiz.querySelectorAll('.cdc-cabeca .cdc-acoes, .cdc-subpasta .cdc-acoes')].map((b) => Math.round(b.getBoundingClientRect().right)));
        assert.ok(Math.max(...direitas) - Math.min(...direitas) <= 1, `${nome}: os ícones alinhados à direita (${direitas})`);
        assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: nenhuma barra no canto`);
        if (visao === 'editor') {
          assert.equal(await secao.locator('.cdc-editar').count(), 0, 'o editor não edita');
          assert.equal(await secao.locator('.cdc-tirar').count(), 0, 'nem tira subpasta');
          assert.equal(await secao.getByRole('combobox', { name: 'A subpasta nova' }).count() + (await secao.getByRole('button', { name: /^Incluir uma subpasta|^\+ subpasta$/ }).count()), 0, 'nem inclui');
          assert.equal(await secao.getByRole('button', { name: /voltar a/ }).count(), 0, 'nem volta ao da atração');
          assert.equal(await secao.locator('.cda-projeto').count(), 0, 'o editor não vê o projeto');
        }
        await p.mouse.move(1, 1);
        await capturarOCard(p, `254b-visao-${nome}`);
        assert.deepEqual(erros, []);
        await ctx.close();
      }
  db.prepare('UPDATE producoes SET caminhos_a_mao = NULL WHERE id = ?').run(festaId);
  console.log('ok: os caminhos do card (#249, #254): o lápis e o copiar no canto, editar a saída com os tokens, o desfazer, as subpastas por /nome + Enter com o copiar e o tirar com desfazer, o caminho longo sem vazar, o "voltar ao da atração", a linha do tempo e o editor só lendo');
}

/**
 * #246, a conversa do card aberto universal: a designer (a Lia) e o editor (o Edu) conversam no mesmo card. O balão do
 * cabeçalho abre o painel ao lado do card (360 px no computador, a metade direita no tablet, a tela toda no celular,
 * com o voltar). A Lia chama o Edu com @ (o autocompletar); o Edu ganha a bolinha nas Produções do topo, que leva ao
 * card com a conversa aberta, e o comentário dela destacado; ele responde. A Lia, com o painel fechado, vê o balão
 * sacudir e a etiqueta "1 novo" (não a bolinha da etapa); abre, edita o dela ("editado"), apaga e desfaz. O Edu não
 * edita nem apaga o da Lia. Com o movimento reduzido, não sacode. Nada vai ao Trello, nem do navegador nem do servidor.
 */
/* ---------- #281: a lista de atrações por cima, e o cadastrar do card ---------- */
/**
 * No card aberto, o "ligar uma atração" abre a lista flutuando por cima: nenhuma seção do card se move (a posição de
 * cada uma, antes e depois de abrir), a lista não passa da janela nem do card, no computador e no celular, claro e
 * escuro, nas visões da designer e do editor (a Lia administradora, que mexe nas Produções, na área da edição). Sem
 * resultado na busca, "Cadastrar «nome»": a atração nova nasce no Teable de mentira, fica ligada ao card e aparece na
 * lista das outras telas (o pedido avulso); o Desfazer da caixinha volta a atração de antes e tira o cadastro. O mesmo
 * no Pedido avulso. Com ANTES=1, só as capturas (o código de antes não tem o cadastrar). Capturas em CAPTURAS.
 */
async function aAtracaoPorCima(navegador, url, db, api) {
  const ANTES = process.env.ANTES === '1';
  const PASTA = CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  // a Lia ligada ao designer dela (a verificação das pessoas, que a partida faz sozinha mais tarde)
  assert.equal((await fetch(`${api}/configuracao/pessoas`, { headers: { 'cf-access-authenticated-user-email': CHEFE } })).status, 200, 'a verificação das pessoas');
  /** A visão de quem olha: a designer é a Lia; o editor também é a Lia, administradora (mexe nas Produções e edita), na
      área da edição. */
  const visao = async (funcao) => {
    db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(funcao === 'editor' ? 'admin' : 'designer', LIA);
    const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ area: funcao === 'editor' ? 'editor' : 'designer' }) });
    assert.equal(r.status, 200, `a área da ${funcao}`);
  };
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  /** O lugar de cada seção e da ficha, em px da página do card (o que a lista não pode mover). */
  const lugares = (painel) =>
    painel.evaluate((raiz) => [...raiz.querySelectorAll('.cu-secao, .cu-ficha > dt, .cu-pe')].map((e) => { const r = e.getBoundingClientRect(); return `${e.className.split(' ')[0]}:${Math.round(r.top)}:${Math.round(r.left)}:${Math.round(r.height)}`; }));
  const parar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  /** A lista inteira dentro da janela e dentro do card. */
  const dentro = async (p, nome) => {
    const lista = p.locator('.menu-ligar').first();
    const [r, card] = await Promise.all([lista.boundingBox(), p.locator('.card-aberto').boundingBox()]);
    const { width, height } = p.viewportSize();
    assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= width + 0.5 && r.y + r.height <= height + 0.5, `${nome}: a lista dentro da janela (${JSON.stringify(r)})`);
    assert.ok(r.x >= card.x - 0.5 && r.x + r.width <= card.x + card.width + 0.5, `${nome}: a lista dentro do card (${JSON.stringify({ r, card })})`);
  };
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const falhas = [];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        await visao(funcao);
        const nome = `${ANTES ? 'antes' : 'depois'}-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        db.prepare("UPDATE producoes SET atracao = 'Festa na Praça' WHERE id = ?").run(festaId);
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes');
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        await abrirAsPracas(p, ['SP'], celular);
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await tocar(festa);
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        await painel.locator('.caminhos-do-card .cda-caminho').first().waitFor({ state: 'attached' });
        await parar(p);
        await p.waitForTimeout(300);
        assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
        const botao = painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first();
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor:not([disabled])').first().waitFor();
        // o botão no meio do card à vista (no celular, longe do pé fixo), como quem vai tocar nele
        await botao.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await p.waitForTimeout(200);
        const antes = await lugares(painel);
        await tocar(botao);
        await p.locator('.menu-ligar input').waitFor();
        await parar(p);
        await p.waitForTimeout(250);
        await foto(p, `${nome}-lista`);
        try {
          assert.deepEqual(await lugares(painel), antes, `${nome}: abrir a lista não move nada no card`);
          await dentro(p, nome);
        } catch (e) {
          falhas.push(e.message);
        }
        const novo = `Arraial ${funcao === 'designer' ? 'da Vila' : 'do Morro'} ${tela === 'celular' ? 'Celular' : 'Mesa'} ${tema === 'dark' ? 'Noite' : 'Dia'}`;
        await p.locator('.menu-ligar input').fill(novo);
        await p.waitForTimeout(250);
        await foto(p, `${nome}-cadastrar`);
        if (!ANTES) {
          const cadastrar = p.getByRole('option', { name: `Cadastrar «${novo}»` });
          await cadastrar.waitFor();
          try {
            assert.deepEqual(await lugares(painel), antes, `${nome}: a busca não move nada no card`);
            await dentro(p, `${nome} (cadastrar)`);
            // (as colunas das Produções atrás do card, com os cards que os outros testes deixaram, não são do card)
            assert.deepEqual((await rolagemNosCantos(p)).filter((x) => !x.startsWith('div.prod-colunas')), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
            assert.deepEqual(await checksVerdes(p), [], `${nome}: nenhum check verde`);
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
          } catch (e) {
            falhas.push(e.message);
          }
          // o cadastro pelo card: uma vez por visão, no computador claro (e o desfazer, no do editor)
          if (tela === 'computador' && tema === 'light') {
            await cadastrar.click();
            // #351: o miniformulário, com o nome da busca
            await p.getByRole('button', { name: 'Cadastrar e ligar' }).click();
            await painel.locator('.pa-valor', { hasText: novo }).waitFor();
            await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
            await foto(p, `${nome}-cadastrada`);
            const cadastro = async () => (await (await fetch(`${api}/cadastros`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json()).atracoes.map((a) => a.nome);
            assert.ok((await cadastro()).includes(novo), `${nome}: a atração nova no Teable`);
            assert.equal(db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(festaId).atracao, novo, `${nome}: ligada ao card`);
            // a atração nova já está na lista do próprio card, sem reabrir
            await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().click();
            await p.locator('.menu-ligar input').fill(novo.split(' ').slice(0, 2).join(' '));
            await p.getByRole('option', { name: novo, exact: true }).waitFor();
            await p.keyboard.press('Escape');
            await p.locator('.menu-ligar').waitFor({ state: 'detached' });
            if (funcao === 'editor') {
              await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
              await painel.locator('.pa-valor', { hasText: 'Festa na Praça' }).waitFor();
              await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
              assert.equal(db.prepare('SELECT atracao FROM producoes WHERE id = ?').get(festaId).atracao, 'Festa na Praça', `${nome}: o desfazer volta a atração de antes`);
              assert.ok(!(await cadastro()).includes(novo), `${nome}: o desfazer tira o cadastro`);
            }
          } else await p.keyboard.press('Escape');
        }
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA && !ANTES) await ladoALado(navegador, PASTA, 'computador-claro-lista', ['designer-computador-claro-lista', 'editor-computador-claro-lista'].map((n) => `depois-${n}`)).catch(() => {});
  if (PASTA) await ladoALado(navegador, PASTA, `${ANTES ? 'antes' : 'depois'}-computador-claro`, [`${ANTES ? 'antes' : 'depois'}-designer-computador-claro-cadastrar`, `${ANTES ? 'antes' : 'depois'}-editor-computador-claro-cadastrar`]);

  await visao('designer');
  // os cinco estilos, claro e escuro: a lista por cima com o "Cadastrar «nome»", sem vazar e sem rolagem no canto
  if (!ANTES) {
    const estilo = (e) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'tema.estilo': e }) });
    for (const e of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
      for (const tema of ['light', 'dark']) {
        const nome = `depois-estilo-${e}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        assert.equal((await estilo(e)).status, 200, `${nome}: o estilo guardado`);
        const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema, deviceScaleFactor: 2 });
        await abrirAsPracas(p, ['SP']);
        await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor:not([disabled])').first().waitFor();
        await parar(p);
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().click();
        await p.locator('.menu-ligar input').fill('Arraial dos Estilos');
        await p.getByRole('option', { name: 'Cadastrar «Arraial dos Estilos»' }).waitFor();
        await parar(p);
        await foto(p, nome);
        try {
          await dentro(p, nome);
          assert.deepEqual((await rolagemNosCantos(p)).filter((x) => !x.startsWith('div.prod-colunas')), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
        } catch (err) {
          falhas.push(err.message);
        }
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
    await estilo('classico');
  }
  // o Pedido avulso: o mesmo seletor, por cima, e o mesmo cadastrar (a atração nova sugere a claquete)
  for (const tema of ['light', 'dark']) {
    const nome = `${ANTES ? 'antes' : 'depois'}-pedido-avulso-${tema === 'dark' ? 'escuro' : 'claro'}`;
    if (!ANTES) db.prepare('DELETE FROM rascunhos_do_pedido').run();
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema, deviceScaleFactor: 2 });
    await abrirAsPracas(p, ['SP']);
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    await p.waitForLoadState('networkidle');
    await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso .cu-pracas').waitFor();
    await parar(p);
    await p.waitForLoadState('networkidle');
    const antes = await lugares(painel);
    await painel.getByRole('button', { name: /Atração/ }).click();
    await p.locator('.menu-ligar input').waitFor();
    await parar(p);
    await foto(p, `${nome}-lista`);
    const novo = `Quermesse ${tema === 'dark' ? 'da Noite' : 'do Dia'}`;
    // a atração cadastrada pelo card (a da designer, que ficou) já está na lista do pedido
    if (!ANTES) {
      await p.locator('.menu-ligar input').fill('Arraial da Vila');
      await p.getByRole('option', { name: 'Arraial da Vila Mesa Dia', exact: true }).waitFor();
    }
    await p.locator('.menu-ligar input').fill(novo);
    await p.waitForTimeout(250);
    await foto(p, `${nome}-cadastrar`);
    if (!ANTES) {
      try {
        assert.deepEqual(await lugares(painel), antes, `${nome}: a lista não move nada no pedido`);
        await dentro(p, nome);
      } catch (e) {
        falhas.push(e.message);
      }
      await p.getByRole('option', { name: `Cadastrar «${novo}»` }).click();
      await p.getByRole('button', { name: 'Cadastrar e ligar' }).click();
      await painel.locator('.pa-valor', { hasText: novo }).waitFor();
      await p.waitForFunction((n) => (document.querySelector('.pedido-claquete')?.value ?? '').startsWith(n), novo.toUpperCase());
      await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
      // na lista do próprio rascunho, sem reabrir
      await painel.getByRole('button', { name: /Atração/ }).click();
      await p.locator('.menu-ligar input').fill('Quermesse');
      await p.getByRole('option', { name: novo, exact: true }).waitFor();
      await p.keyboard.press('Escape');
      await p.locator('.menu-ligar').waitFor({ state: 'detached' });
      // a atração nova está na lista do card aberto (as outras telas)
      await p.keyboard.press('Escape');
      await painel.waitFor({ state: 'detached' });
      await cardDe(p, 'Festa na Praça').locator('.prod-claquete').click();
      const card = p.getByRole('dialog');
      await card.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().click();
      await p.locator('.menu-ligar input').fill(novo.split(' ')[0]);
      await p.getByRole('option', { name: novo, exact: true }).waitFor();
      await p.keyboard.press('Escape');
    }
    assert.deepEqual(erros, [], `${nome}: sem erro na página`);
    await ctx.close();
  }
  db.prepare("UPDATE producoes SET atracao = 'Festa na Praça' WHERE id = ?").run(festaId);
  assert.deepEqual(falhas, [], 'a lista por cima em todas as telas');
  console.log('ok: a lista de atrações por cima e o cadastrar do card (#281)');
}

/**
 * #281, o ligar da claquete: na revisão do editor (o "cadastrar" da claquete) e na fila (o "cadastrar a atração" da
 * ficha), o mesmo "Cadastrar «nome»" do card. A atração nasce no Teable de mentira com a key da claquete, a claquete (e
 * a ficha da fila) passa a mostrar a atração, e reabrir o ligar já mostra a nova na lista. Na revisão, o Desfazer da
 * caixinha volta ao de antes e tira o cadastro. Capturas em CAPTURAS.
 */
async function oCadastrarNaClaquete(navegador, url, db, api) {
  const PASTA = CAPTURAS;
  const em = new Date().toISOString();
  const doc = { type: 'doc', content: [PARAGRAFO('LOC: a festa junina fictícia.')] };
  const roteiro = (id, claquete) => {
    const meta = { claquete, programa: '', redator: 'Rita Sousa', selo: 'A12' };
    db.prepare('INSERT OR REPLACE INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(id, CHEFE, 'Chefe', JSON.stringify(meta), JSON.stringify(doc), 0, em, em);
  };
  roteiro('roteiro-quadrilha-e2e', `QUADRILHA DA SERRA ${dm(4)} SP`);
  roteiro('roteiro-sarau-e2e', `SARAU DO BAIRRO ${dm(5)} SP`);
  roteiro('roteiro-sarau-2-e2e', `SARAU DO BAIRRO ${dm(6)} SP`);
  db.prepare("UPDATE usuarios SET papel = 'designer' WHERE email = ?").run(LIA);
  const cadastro = async () => (await (await fetch(`${api}/cadastros`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json()).atracoes;
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));

  // 1. a revisão do editor: o "cadastrar" da claquete
  for (const tema of ['light', 'dark']) {
    const sufixo = tema === 'dark' ? 'escuro' : 'claro';
    const novo = `Quadrilha da Serra ${tema === 'dark' ? 'Noite' : 'Dia'}`;
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: tema, deviceScaleFactor: 2 }, '#/editor/r/roteiro-quadrilha-e2e', { vocab: null });
    p.setDefaultTimeout(15_000);
    const claquete = p.locator('section.claquete');
    await claquete.getByRole('button', { name: 'cadastrar' }).click();
    const balao = p.getByRole('dialog', { name: 'Ligar a uma atração' });
    await balao.locator('.menu-ligar input').fill(novo);
    const opcao = balao.getByRole('option', { name: `Cadastrar «${novo}»` });
    await opcao.waitFor();
    await foto(p, `depois-claquete-revisao-${sufixo}-cadastrar`);
    await opcao.click();
    await balao.getByRole('button', { name: 'Cadastrar e ligar' }).click();
    await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
    await claquete.locator('.cadastrar-c').waitFor({ state: 'detached' });
    assert.match(await claquete.innerText(), new RegExp(novo), `revisão ${sufixo}: a atração na claquete`);
    const nova = (await cadastro()).find((a) => a.nome === novo);
    assert.ok(nova, `revisão ${sufixo}: a atração nova no Teable`);
    assert.deepEqual(nova.keys.map((k) => k.key), ['QUADRILHA DA SERRA'], `revisão ${sufixo}: com a key da claquete`);
    await foto(p, `depois-claquete-revisao-${sufixo}-cadastrada`);
    // o Desfazer volta a claquete sem atração e tira o cadastro (a key fica livre para a próxima volta)
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await claquete.getByRole('button', { name: 'cadastrar' }).waitFor();
    await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
    assert.ok(!(await cadastro()).some((a) => a.nome === novo), `revisão ${sufixo}: o desfazer tira o cadastro`);
    // e o roteiro guardado volta sem a atração
    const programa = () => JSON.parse(db.prepare('SELECT meta FROM roteiros WHERE id = ?').get('roteiro-quadrilha-e2e').meta).programa ?? '';
    for (let t = 0; programa() && t < 50; t++) await p.waitForTimeout(200);
    assert.equal(programa(), '', `revisão ${sufixo}: o roteiro guardado sem a atração`);
    assert.deepEqual(erros, [], `revisão ${sufixo}: sem erro na página`);
    await ctx.close();
  }

  // 2. a fila: o "cadastrar a atração" da ficha do roteiro
  {
    const novo = 'Sarau do Bairro';
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'light', deviceScaleFactor: 2 }, '#/designer', { vocab: null });
    p.setDefaultTimeout(15_000);
    const ficha = p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).first();
    await ficha.getByRole('button', { name: /cadastrar a atração/ }).click();
    const balao = p.getByRole('dialog', { name: 'Ligar a uma atração' });
    await balao.locator('.menu-ligar input').fill(novo);
    const opcao = balao.getByRole('option', { name: `Cadastrar «${novo}»` });
    await opcao.waitFor();
    await foto(p, 'depois-claquete-fila-claro-cadastrar');
    await opcao.click();
    await balao.getByRole('button', { name: 'Cadastrar e ligar' }).click();
    await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
    const nova = (await cadastro()).find((a) => a.nome === novo);
    assert.ok(nova, 'fila: a atração nova no Teable');
    assert.deepEqual(nova.keys.map((k) => k.key), ['SARAU DO BAIRRO'], 'fila: com a key da claquete');
    // a fila reconhece os dois roteiros pela key: as fichas saem do "cadastrar a atração"
    const programa = (id) => JSON.parse(db.prepare('SELECT meta FROM roteiros WHERE id = ?').get(id).meta).programa ?? '';
    const esperar = async (cond, oque) => {
      for (let t = 0; !cond() && t < 75; t++) await p.waitForTimeout(200);
      assert.ok(cond(), oque);
    };
    await esperar(() => programa('roteiro-sarau-e2e') === novo && programa('roteiro-sarau-2-e2e') === novo, 'fila: os dois roteiros reconhecidos pela key');
    // #411: o servidor já reconheceu; a fila na tela acompanha pelo aviso ao vivo, um instante depois (com a máquina
    // carregada, depois da conferência)
    await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).getByRole('button', { name: /cadastrar a atração/ }).first().waitFor({ state: 'detached' });
    assert.equal(await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).getByRole('button', { name: /cadastrar a atração/ }).count(), 0, 'fila: as fichas do Sarau sem o "cadastrar a atração"');
    await foto(p, 'depois-claquete-fila-claro-cadastrada');
    // o Desfazer: o cadastro sai e os dois roteiros voltam sem atração (nenhum aponta para a removida)
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await esperar(() => programa('roteiro-sarau-e2e') === '' && programa('roteiro-sarau-2-e2e') === '', 'fila: o desfazer volta os dois roteiros sem atração');
    assert.ok(!(await cadastro()).some((a) => a.nome === novo), 'fila: o desfazer tira o cadastro');
    await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
    await p.reload();
    await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).first().getByRole('button', { name: /cadastrar a atração/ }).waitFor();
    assert.equal(await p.locator('.ficha, [data-roteiro]', { hasText: 'SARAU DO BAIRRO' }).getByRole('button', { name: /cadastrar a atração/ }).count(), 2, 'fila: as duas fichas voltam a pedir a atração');
    await foto(p, 'depois-claquete-fila-claro-desfeita');
    // de novo, para a revisão ver a cadastrada na lista dela
    await ficha.getByRole('button', { name: /cadastrar a atração/ }).click();
    await balao.locator('.menu-ligar input').fill(novo);
    await balao.getByRole('option', { name: `Cadastrar «${novo}»` }).click();
    await balao.getByRole('button', { name: 'Cadastrar e ligar' }).click();
    await p.locator('.desfazer', { hasText: `${novo} cadastrada` }).waitFor();
    assert.deepEqual(erros, [], 'fila: sem erro na página');
    await ctx.close();
  }
  // a cadastrada pela fila já está na lista do ligar da revisão
  {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, '#/editor/r/roteiro-quadrilha-e2e', { vocab: null });
    await p.locator('section.claquete').getByRole('button', { name: 'cadastrar' }).click();
    const balao = p.getByRole('dialog', { name: 'Ligar a uma atração' });
    await balao.locator('.menu-ligar input').fill('sarau');
    await balao.getByRole('option', { name: 'Sarau do Bairro', exact: true }).waitFor();
    await ctx.close();
  }
  console.log('ok: o "Cadastrar «nome»" no ligar da claquete, na revisão e na fila (#281)');
}

/* ---------- #351: o ligar uma atração pelas keys, a sugestão pela claquete e o cadastro rápido ---------- */
/**
 * No card aberto do "VC NO BBB 2 A <data>", o "ligar uma atração": a busca "bbb" acha o Big Brother Brasil (que tem a
 * key BBB, não o nome) e o Cine BBB; a lista abre com o Big Brother Brasil no topo, sugerido pela claquete (a key BBB
 * escrita nela); passar o mouse pela lista de cima a baixo não rola a lista, e o clique no último item liga; o
 * "Cadastrar «bbb»" abre o miniformulário com o nome, a key da claquete (VC NO BBB, sem a data, a letra e a versão) e a
 * categoria das parecidas (Variedades); "Cadastrar e ligar" grava no Teable de mentira pela rota da Configuração, liga
 * ao card, e o Desfazer volta. Nas visões da designer e do editor, no computador e no celular, claro e escuro. Capturas
 * em CAPTURAS_351 (ou CAPTURAS).
 */
async function oLigarDaAtracao(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_351 || CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const comoChefe = { 'cf-access-authenticated-user-email': CHEFE };
  const cadastro = async () => (await (await fetch(`${api}/cadastros`, { headers: comoChefe })).json()).atracoes;
  // as atrações do palco: o Big Brother Brasil (a key BBB), o Cine BBB e outras doze, para a lista rolar
  const NOVAS = [
    ['Big Brother Brasil', ['BBB'], 'Variedades'],
    ['Cine BBB', ['CINE BBB'], 'Variedades'],
    ...Array.from({ length: 12 }, (_, i) => [`Bloco de Rolar ${String(i + 1).padStart(2, '0')}`, [`BLOCO DE ROLAR ${i + 1}`], 'Shows']),
  ];
  const ja = (await cadastro()).map((a) => a.nome);
  for (const [nome, keys, categoria] of NOVAS)
    if (!ja.includes(nome)) {
      const r = await fetch(`${api}/cadastros/atracoes`, { method: 'POST', headers: { ...comoChefe, 'content-type': 'application/json' }, body: JSON.stringify({ nome, keys, categoria, acervo: 'proprio', campos: {}, outra: true }) });
      assert.ok(r.ok, `a atração ${nome} no Teable de mentira (${r.status} ${await r.text()})`);
    }
  const agoraIso = new Date().toISOString();
  const CLAQUETE = `VC NO BBB 2 A ${dm(3)}`;
  db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, entrada_em, criada_em, atualizada_em, arquivada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)').run('p351-bbb', CLAQUETE, 'SP', 'entrada', '[]', '["VOCÊ NO BBB"]', ha(1), agoraIso, agoraIso);
  db.prepare("UPDATE producoes SET atracao = NULL WHERE id = 'p351-bbb'").run();
  db.prepare("UPDATE usuarios SET pracas = NULL WHERE email = ?").run(LIA);
  const visao = async (funcao) => {
    db.prepare('UPDATE usuarios SET papel = ? WHERE email = ?').run(funcao === 'editor' ? 'admin' : 'designer', LIA);
    const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ area: funcao === 'editor' ? 'editor' : 'designer' }) });
    assert.equal(r.status, 200, `a área da ${funcao}`);
  };
  const atracaoDoCard = () => db.prepare("SELECT atracao FROM producoes WHERE id = 'p351-bbb'").get().atracao ?? '';
  const parar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const opcoes = (p) => p.locator('.menu-ligar [role="option"]').evaluateAll((l) => l.map((e) => e.querySelector('.nome-da-opcao')?.textContent ?? e.textContent.trim()));
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  const falhas = [];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoesDaTela] of TELAS)
      for (const tema of ['light', 'dark']) {
        await visao(funcao);
        db.prepare("UPDATE producoes SET atracao = NULL WHERE id = 'p351-bbb'").run();
        const nome = `depois-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        // o vocabulário com as keys do cadastro (o Postgres do Teable de mentira, relido depois de um desfazer, não traz as keys)
        const vocab = { ...VOCAB, programas: (await cadastro()).map((a) => ({ nome: a.nome, chaves: a.keys.map((k) => k.key), categoria: a.categoria })) };
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoesDaTela, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes', { vocab });
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        await abrirAsPracas(p, ['SP'], celular);
        const claq = cardDe(p, 'VC NO BBB').locator('.prod-claquete');
        await claq.scrollIntoViewIfNeeded();
        await tocar(claq);
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor:not([disabled])').first().waitFor();
        await parar(p);
        assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
        const botao = painel.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first();
        await botao.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await p.waitForTimeout(200);
        await tocar(botao);
        await p.locator('.menu-ligar input').waitFor();
        await parar(p);
        // a sugestão pela claquete: o Big Brother Brasil no topo, com a marca
        try {
          const lista = await opcoes(p);
          assert.equal(lista[0], 'Big Brother Brasil', `${nome}: a sugerida pela claquete no topo (${lista.slice(0, 3)})`);
          assert.equal(await p.locator('.menu-ligar [role="option"]').first().locator('.marca-da-opcao').innerText(), 'sugerida', `${nome}: a marca da sugerida`);
        } catch (e) {
          falhas.push(e.message);
        }
        await foto(p, `${nome}-lista`);
        // a busca por key
        await p.locator('.menu-ligar input').fill('bbb');
        await p.getByRole('option', { name: 'Big Brother Brasil', exact: true }).waitFor();
        try {
          const lista = await opcoes(p);
          assert.ok(lista.includes('Cine BBB') && lista[0] === 'Big Brother Brasil', `${nome}: "bbb" acha pela key e pelo nome (${lista})`);
          assert.deepEqual(await checksVerdes(p), [], `${nome}: nenhum check verde`);
          assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
        } catch (e) {
          falhas.push(e.message);
        }
        await foto(p, `${nome}-busca`);
        // o miniformulário: o nome, a key da claquete e a categoria das parecidas
        await tocar(p.getByRole('option', { name: 'Cadastrar «bbb»' }));
        const form = p.getByRole('group', { name: 'Cadastrar atração' });
        await form.locator('.keys .key:not(.nova)').first().waitFor();
        try {
          assert.equal(await form.getByLabel('Nome da atração').inputValue(), 'bbb', `${nome}: o nome da busca`);
          assert.deepEqual(await form.locator('.keys .key:not(.nova)').allInnerTexts(), ['VC NO BBB'], `${nome}: a key sugerida pela claquete`);
          await form.getByRole('radio', { name: 'Variedades' }).waitFor();
          assert.equal(await form.getByRole('radio', { name: 'Variedades' }).getAttribute('aria-checked'), 'true', `${nome}: a categoria das parecidas`);
          const [caixa, card] = await Promise.all([p.locator('.menu-ligar').boundingBox(), p.locator('.card-aberto').boundingBox()]);
          const { width, height } = p.viewportSize();
          assert.ok(caixa.x >= card.x - 0.5 && caixa.x + caixa.width <= Math.min(width, card.x + card.width) + 0.5 && caixa.y >= 0 && caixa.y + caixa.height <= height + 0.5, `${nome}: o miniformulário dentro do card e da janela (${JSON.stringify({ caixa, card })})`);
          assert.deepEqual((await rolagemNosCantos(p)).filter((x) => !x.startsWith('div.prod-colunas')), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
        } catch (e) {
          falhas.push(e.message);
        }
        await foto(p, `${nome}-cadastro`);
        if (tela === 'computador' && tema === 'light') {
          // o "+ key" e o cadastrar: grava, liga e desfaz
          await form.getByRole('button', { name: 'key', exact: true }).click();
          await form.getByLabel('Key nova').fill('BBB VC');
          await form.getByLabel('Key nova').press('Enter');
          assert.deepEqual(await form.locator('.keys .key:not(.nova)').allInnerTexts(), ['VC NO BBB', 'BBB VC'], `${nome}: o "+ key"`);
          await form.getByRole('button', { name: 'Cadastrar e ligar' }).click();
          await painel.locator('.pa-valor', { hasText: 'bbb' }).waitFor();
          await p.locator('.desfazer', { hasText: 'bbb cadastrada' }).waitFor();
          await foto(p, `${nome}-cadastrada`);
          const feita = (await cadastro()).find((a) => a.nome === 'bbb');
          assert.ok(feita, `${nome}: a atração nova no Teable`);
          assert.deepEqual(feita.keys.map((k) => k.key).sort(), ['BBB VC', 'VC NO BBB'], `${nome}: com as keys do miniformulário`);
          assert.equal(feita.categoria, 'Variedades', `${nome}: com a categoria sugerida`);
          assert.equal(atracaoDoCard(), 'bbb', `${nome}: ligada ao card`);
          await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
          await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
          for (let t = 0; atracaoDoCard() && t < 50; t++) await p.waitForTimeout(200);
          assert.equal(atracaoDoCard(), '', `${nome}: o desfazer volta o card sem atração`);
          assert.ok(!(await cadastro()).some((a) => a.nome === 'bbb'), `${nome}: o desfazer tira o cadastro`);
          // a lista sem rolar sozinha: o mouse de cima a baixo não rola; rolada até o fim, o mouse não a mexe e o clique no último liga
          await botao.click();
          await p.locator('.menu-ligar input').waitFor();
          await parar(p);
          const ul = p.locator('.menu-ligar ul');
          const caixa = await ul.boundingBox();
          const rolagem = () => ul.evaluate((e) => e.scrollTop);
          assert.ok(await ul.evaluate((e) => e.scrollHeight > e.clientHeight + 20), `${nome}: a lista é longa o bastante para rolar`);
          for (let y = caixa.y + 4; y < caixa.y + caixa.height - 2; y += 6) await p.mouse.move(caixa.x + caixa.width / 2, y);
          assert.equal(await rolagem(), 0, `${nome}: o mouse descendo pela lista não a rola`);
          await p.mouse.wheel(0, 2000);
          await p.waitForFunction(() => { const e = document.querySelector('.menu-ligar ul'); return e.scrollTop + e.clientHeight >= e.scrollHeight - 1; });
          const noFim = await rolagem();
          for (let y = caixa.y + caixa.height - 4; y > caixa.y + 2; y -= 6) await p.mouse.move(caixa.x + caixa.width / 2, y);
          for (let y = caixa.y + 4; y < caixa.y + caixa.height - 2; y += 6) await p.mouse.move(caixa.x + caixa.width / 2, y);
          assert.equal(await rolagem(), noFim, `${nome}: o mouse subindo e descendo não muda a rolagem`);
          const ultima = p.locator('.menu-ligar [role="option"]').last();
          const nomeDaUltima = await ultima.locator('.nome-da-opcao').innerText();
          await foto(p, `${nome}-lista-no-fim`);
          await ultima.click();
          for (let t = 0; atracaoDoCard() !== nomeDaUltima && t < 50; t++) await p.waitForTimeout(200);
          assert.equal(atracaoDoCard(), nomeDaUltima, `${nome}: o clique no último item liga`);
          // as setas continuam rolando a lista
          await botao.click();
          await p.locator('.menu-ligar input').waitFor();
          for (let i = 0; i < 13; i++) await p.keyboard.press('ArrowDown');
          assert.ok((await rolagem()) > 0, `${nome}: as setas rolam a lista`);
          await p.keyboard.press('Escape');
        } else await p.keyboard.press('Escape');
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA) await ladoALado(navegador, PASTA, 'computador-claro-351', ['depois-designer-computador-claro-cadastro', 'depois-editor-computador-claro-cadastro']).catch((e) => falhas.push(`lado a lado: ${e.message}`));
  db.prepare("UPDATE producoes SET arquivada = 1 WHERE id = 'p351-bbb'").run();
  await visao('designer');
  assert.deepEqual(falhas, [], 'o ligar uma atração (#351)');
  console.log('ok: o ligar uma atração (#351): a busca pelas keys, a sugestão pela claquete no topo, a lista que não rola com o mouse e o cadastro rápido com as keys e a categoria sugeridas, ligado ao card com o desfazer');
}

/* ---------- #296: o botão principal que estica centra o texto ---------- */
/**
 * As capturas do #296 (com ANTES=1, as do código de antes), em FOTOS_296: o Pedido avulso com o "Juntar" e o "Criar
 * card novo" (a claquete igual), no celular e no computador, claro e escuro, e o card aberto com o "Produzir" no
 * celular, para comparar. Depois, a varredura: as telas do app no celular e no computador, cada `.botao` mais largo que
 * o texto com o texto no centro (sem ANTES, falha com algum fora; com ANTES, só lista).
 */
async function asFotosDo296(navegador, url, db) {
  const PASTA = process.env.FOTOS_296;
  const ANTES = process.env.ANTES === '1';
  const pre = ANTES ? 'antes' : 'depois';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const festa = `Festa na Praça ${dm(3)} SP`;
  const TELAS = [['celular', devices['iPhone 13']], ['computador', { viewport: { width: 1440, height: 900 } }]];
  for (const [tela, opcoes] of TELAS) for (const tema of ['light', 'dark']) {
    db.prepare('DELETE FROM rascunhos_do_pedido').run();
    const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema });
    p.setDefaultTimeout(20_000);
    await p.locator('.prod-bloco').first().waitFor();
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if (await kanban.count() && (await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) await sp.click();
    const mais = coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' });
    await mais.scrollIntoViewIfNeeded();
    await mais.click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso').waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(festa.toUpperCase());
    await painel.getByRole('button', { name: '+ arte' }).click();
    await p.keyboard.type('vinheta');
    await p.keyboard.press('Enter');
    await painel.locator('.pedido-igual').waitFor();
    await p.keyboard.press('Escape');
    await painel.getByRole('button', { name: `Juntar a ${festa}` }).waitFor();
    await painel.locator('.pedido-pe').scrollIntoViewIfNeeded();
    await p.waitForTimeout(400);
    const tm = tema === 'dark' ? 'escuro' : 'claro';
    await p.screenshot({ path: join(PASTA, `${pre}-pedido-${tela}-${tm}.png`) });
    await painel.locator('.pedido-pe').screenshot({ path: join(PASTA, `${pre}-pedido-pe-${tela}-${tm}.png`) });
    const fora = await botoesDescentrados(p, '.pedido-pe');
    console.log(`${pre} ${tela} ${tm}: no pé do pedido, fora do centro: ${JSON.stringify(fora)}`);
    if (!ANTES) assert.deepEqual(fora, [], `${tela} ${tm}: o pé do pedido`);
    console.log(`${tela} ${tm}: pedido fotografado`);
    await ctx.close();
    // o card aberto com o botão principal do pé, para comparar
    if (tela === 'celular') {
      db.prepare('DELETE FROM rascunhos_do_pedido').run();
      const { ctx: c2, p: p2 } = await abrir(navegador, url, { ...opcoes, colorScheme: tema });
      p2.setDefaultTimeout(20_000);
      await p2.locator('.prod-bloco').first().waitFor();
      const claquete = coluna(p2, 'SP', 'entrada').locator('.prod-claquete').first();
      await claquete.scrollIntoViewIfNeeded();
      await claquete.click();
      const card = p2.getByRole('dialog');
      await card.locator('.cu-pe').waitFor();
      await p2.waitForTimeout(800);
      await card.locator('.cu-pe').scrollIntoViewIfNeeded();
      await p2.waitForTimeout(400);
      await p2.screenshot({ path: join(PASTA, `${pre}-card-aberto-${tela}-${tm}.png`) });
      await c2.close();
    }
  }
  // a varredura: as telas do app, no celular e no computador
  const HASHES = ['#/designer/producoes', '#/editor/producoes', '#/designer', '#/roteiros', '#/pauta/dia', '#/pauta/semana', '#/pauta/montar', '#/campanhas', '#/filmes', '#/cadastros', '#/correcoes', '#/andamento', '#/configuracao', '#/configuracao/pauta', '#/configuracao/sistema', '#/configuracao/filmes', '#/configuracao/atracoes', '#/configuracao/grafia', '#/redator'];
  const todos = [];
  for (const [tela, opcoes] of TELAS) {
    const { ctx, p } = await abrir(navegador, url, opcoes, HASHES[0], { email: CHEFE });
    p.setDefaultTimeout(20_000);
    for (const h of HASHES) {
      await p.goto(`${url}${h}`);
      await p.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(800);
      console.log(`varri ${tela} ${h}`);
      const fora = await botoesDescentrados(p);
      if (fora.length) todos.push(`${tela} ${h}: ${fora.join('; ')}`);
    }
    await ctx.close();
  }
  console.log(`${pre}: botões esticados fora do centro nas telas:\n${todos.join('\n') || '(nenhum)'}`);
  if (!ANTES) assert.deepEqual(todos, [], 'nenhum botão esticado com o texto fora do centro');
  console.log('ok: as fotos do #296');
}

/* ---------- #211: o Pedido avulso na Entrada ---------- */
/**
 * A Lia (Designer, com o "pedir arte") pede pelo "+ pedido" da Entrada do SP: o rascunho no card aberto, com a claquete
 * sugerida pela atração e pelo dia, as artes pelo mesmo "+ arte" do card e a classificação. "Criar card novo" faz o card
 * nascer no PROMeiro (na Entrada do SP, com o "novo") e no Trello de mentira (na entrada do SP, com o checklist). Depois,
 * outro pedido, de Alteração: a sugestão acha a Festa na Praça pelo nome, e "Juntar a…" põe a alteração no card dela
 * (no Trello, "ALTERAÇÃO: " no checklist). A claquete igual à de uma Produção aberta trava o criar. O redator não vê o
 * botão. Sem unha, sem rolar para o lado, claro e escuro, e no celular.
 */
async function oPedidoAvulso(navegador, url, db, chamadasAoTrello, cardsCriados, itensDe) {
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const unhas = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const festa = `Festa na Praça ${dm(3)} SP`;
  const abrirOSP = async (p) => {
    await p.locator('.prod-bloco').first().waitFor();
    // o Kanban, onde a Entrada tem o "+ pedido"
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await sp.click();
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
  };
  /** Abre o rascunho pelo "+ pedido" da Entrada do SP e espera o painel parar (o crescer do card e a leitura). */
  const abrirOPedido = async (p) => {
    // a tela relida depois do pedido anterior não troca o botão no meio do clique
    await p.waitForLoadState('networkidle');
    await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso .cu-pracas, .pedido-avulso .cu-praca').first().waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    await p.waitForLoadState('networkidle');
    return painel;
  };
  // o rascunho guardado (#289) de um passo (o fechado no Esc) não passa para o seguinte
  const semRascunho = () => db.prepare('DELETE FROM rascunhos_do_pedido').run();
  for (const tema of ['light', 'dark']) {
    semRascunho();
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
    await abrirOSP(p);
    const antes = chamadasAoTrello.length;
    // 1. o pedido novo: o rascunho cresce do "+ pedido" da Entrada do SP
    await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
    const painel = p.getByRole('dialog');
    await painel.locator('.pedido-avulso').waitFor();
    // a praça: a do bloco (a Lia pede em todas: a troca de praça do card, com o SP escolhido)
    await painel.locator('.cu-pracas [role="radio"][aria-checked="true"]', { hasText: 'SP' }).waitFor();
    // #282: os Filmes e os VTs depois das praças, pelo nome; e nada do seletor cortado (a primeira opção inteira, dentro
    // do raio, dentro do card)
    assert.deepEqual(await textos(painel.locator('.cu-pracas [role="radio"]')), ['G5', 'RJ', 'SP', 'INTER', 'Filmes', 'VTs']);
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
    const corte = await painel.locator('.cu-pracas').evaluate((seg) => {
      const s = seg.getBoundingClientRect();
      const linha = seg.closest('.cu-linha').getBoundingClientRect();
      const primeira = seg.querySelector('[role="radio"]').getBoundingClientRect();
      const recorte = getComputedStyle(seg.closest('.cu-linha')).clipPath.match(/inset\(([^)]+)\)/)?.[1].split(/\s+/).map(parseFloat) ?? [0, 0, 0, 0];
      const visivelDesde = linha.left + (recorte[3] ?? recorte[1] ?? 0);
      return { dentro: s.left >= visivelDesde - 0.5, primeira: primeira.left >= s.left + 1, card: s.right <= seg.closest('.card-aberto').getBoundingClientRect().right };
    });
    assert.deepEqual(corte, { dentro: true, primeira: true, card: true }, `o seletor das praças sem o corte na esquerda (${JSON.stringify(corte)})`);
    // a classificação: a Nova é a escolhida (a opção que não está escolhida mostra só o ícone)
    assert.equal(await painel.locator('.pedido-classificacao [data-classificacao="nova"]').getAttribute('aria-checked'), 'true');
    // falta a claquete e a arte: os dois botões travados
    assert.match(await painel.locator('.pedido-falta').textContent(), /a claquete/);
    assert.equal(await painel.getByRole('button', { name: 'Criar card novo' }).isDisabled(), true);
    // a atração sugere a claquete: o nome (sem a key no cadastro) e o dia de hoje
    await painel.getByRole('button', { name: /Atração/ }).click();
    await painel.locator('.menu-ligar input').fill('domingo');
    await painel.locator('.menu-ligar li', { hasText: 'Domingo Show' }).click();
    const claquete = painel.getByRole('textbox', { name: 'A claquete do pedido' });
    await p.waitForFunction(() => /^DOMINGO SHOW \d\d\/\d\d$/.test(document.querySelector('.pedido-claquete')?.value ?? ''));
    const sugerida = await claquete.inputValue();
    assert.equal(sugerida, `DOMINGO SHOW ${dm(0)}`);
    // editável: a pessoa completa a claquete
    await claquete.fill(`${sugerida} CHROMA ${tema === 'light' ? 'CLARO' : 'ESCURO'}`);
    // as artes, pelo mesmo "+ arte" do card (#289: o Enter já abre o campo da próxima)
    await painel.getByRole('button', { name: '+ arte' }).click();
    for (const arte of ['chroma 1', 'chroma 2']) {
      await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill(arte);
      await p.keyboard.press('Enter');
    }
    await painel.locator('.pa-artes li', { hasText: 'CHROMA 2' }).waitFor();
    assert.equal(await painel.locator('.pedido-falta').count(), 0, 'nada mais falta');
    assert.deepEqual(await unhas(painel), [], 'o rascunho sem unha');
    await semRolagemDeLado(p, `o rascunho do pedido (${tema})`);
    await capturar(p, `211-pedido-novo-rascunho-${tema === 'light' ? 'claro' : 'escuro'}`);
    await painel.getByRole('button', { name: 'Criar card novo' }).click();
    await painel.waitFor({ state: 'detached' });
    // o card na Entrada do SP, com o "novo", e a caixinha do desfazer
    const nome = `DOMINGO SHOW ${dm(0)} CHROMA ${tema === 'light' ? 'CLARO' : 'ESCURO'}`;
    const novo = coluna(p, 'SP', 'entrada').locator('.prod-card', { has: p.locator('.prod-claquete', { hasText: nome }) });
    await novo.waitFor();
    await novo.locator('.prod-pedido-novo', { hasText: 'novo' }).waitFor();
    await p.locator('.desfazer', { hasText: 'Criou o card' }).waitFor();
    // no Trello de mentira: o card na entrada do SP, com o checklist das artes
    const criado = cardsCriados.find((c) => c.nome === nome);
    assert.ok(criado, 'o card nasceu no Trello');
    assert.equal(criado.lista, 'entradaSP');
    assert.deepEqual(itensDe(criado.id).map((i) => i.name), ['CHROMA 1', 'CHROMA 2']);
    await capturar(p, `211-pedido-novo-na-entrada-${tema === 'light' ? 'claro' : 'escuro'}`);

    // 2. a Alteração juntada: a sugestão acha a Festa pelo nome; a escolhida vira o "Juntar a…"
    await abrirOPedido(p);
    await painel.locator('.pedido-classificacao [data-classificacao="alteracao"]').click();
    await claquete.fill('festa');
    const parecida = painel.locator('.pedido-parecida', { hasText: 'Festa na Praça' });
    await parecida.waitFor();
    await parecida.locator('.prod-card').click();
    assert.equal(await parecida.getAttribute('aria-checked'), 'true');
    await painel.getByRole('button', { name: '+ alteração' }).click();
    await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).fill(`selo ${tema}`);
    await p.keyboard.press('Enter');
    // a alteração aparece como na lista Alterações do card
    await painel.locator('.cu-alteracoes li', { hasText: `SELO ${tema.toUpperCase()}` }).waitFor();
    await capturar(p, `211-pedido-juntar-alteracao-${tema === 'light' ? 'claro' : 'escuro'}`);
    await painel.getByRole('button', { name: `Juntar a ${festa}` }).click();
    await painel.waitFor({ state: 'detached' });
    await p.locator('.desfazer', { hasText: 'Juntou' }).waitFor();
    // no Trello de mentira: o item "ALTERAÇÃO: " no checklist do card da Festa, e nenhum card novo
    assert.ok(itensDe(card(2)).some((i) => i.name === `ALTERAÇÃO: SELO ${tema.toUpperCase()}`), 'a alteração no checklist da Festa');
    assert.equal(cardsCriados.filter((c) => /FESTA/.test(c.nome)).length, 0, 'juntar não cria card');
    const festaNaTela = cardDe(p, 'Festa na Praça');
    await festaNaTela.locator('.prod-pedido-novo').waitFor();
    // no card aberto, a alteração na lista Alterações
    await festaNaTela.locator('.prod-claquete').click();
    await p.getByRole('dialog').locator('.cu-alteracoes li', { hasText: `SELO ${tema.toUpperCase()}` }).waitFor();
    await capturar(p, `211-pedido-juntado-no-card-${tema === 'light' ? 'claro' : 'escuro'}`);
    await p.keyboard.press('Escape');
    await p.getByRole('dialog').waitFor({ state: 'detached' });

    // 3. a claquete igual à de uma Produção aberta na mesma praça só pode ser juntada
    await abrirOPedido(p);
    await claquete.fill(festa.toUpperCase());
    await painel.getByRole('button', { name: '+ arte' }).click();
    await painel.getByRole('textbox', { name: 'O nome da arte nova' }).fill('vinheta');
    await p.keyboard.press('Enter');
    await painel.locator('.pedido-igual').waitFor();
    assert.equal(await painel.getByRole('button', { name: 'Criar card novo' }).isDisabled(), true, 'a claquete igual trava o criar');
    await painel.getByRole('button', { name: `Juntar a ${festa}` }).waitFor();
    await capturar(p, `211-pedido-claquete-igual-${tema === 'light' ? 'claro' : 'escuro'}`);
    // #296: na largura do celular, o "Juntar" e o "Criar card novo" esticam e o texto fica no centro (1 px), como o
    // principal do card aberto; no computador, na largura do texto, também no centro
    for (const [largura, altura] of [[390, 844], [COMPUTADOR, 1000]]) {
      await p.setViewportSize({ width: largura, height: altura });
      await p.waitForTimeout(150);
      for (const nome of [`Juntar a ${festa}`, 'Criar card novo']) {
        const b = await painel.getByRole('button', { name: nome }).boundingBox();
        if (largura < 600) assert.ok(b.width > 300, `${nome} estica no celular (${b.width})`);
      }
      assert.deepEqual(await botoesDescentrados(p, '.pedido-pe'), [], `os botões do pedido com o texto no centro a ${largura}px`);
    }
    // #289: o primeiro Esc encerra o campo da próxima arte; o segundo fecha o pedido
    await p.keyboard.press('Escape');
    await painel.getByRole('textbox', { name: 'O nome da arte nova' }).waitFor({ state: 'detached' });
    await p.keyboard.press('Escape');
    await painel.waitFor({ state: 'detached' });
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.startsWith('POST /cards')), 'o servidor escreveu no Trello');
    assert.deepEqual(erros, []);
    await ctx.close();
  }

  // no celular: o rascunho ocupa a tela, sem rolar para o lado
  semRascunho();
  {
    const { ctx, p } = await abrir(navegador, url, { ...devices['iPhone 13'] });
    await p.locator('.prod-bloco').first().waitFor();
    const botao = p.getByRole('button', { name: '+ pedido' }).first();
    await botao.scrollIntoViewIfNeeded();
    await botao.click();
    await p.getByRole('dialog').locator('.pedido-avulso').waitFor();
    await semRolagemDeLado(p, 'o rascunho do pedido no celular');
    // #296: o "Criar card novo" na largura toda, com o texto no centro, como o principal do card aberto
    assert.deepEqual(await botoesDescentrados(p, '.pedido-pe'), [], 'o Criar card novo com o texto no centro no celular');
    await capturar(p, '211-pedido-celular');
    await ctx.close();
  }

  // #362: a alteração juntada à Jogo Final (Entregue, no G5) a reabre: o card vai em 2º na entrada do G5 (entre o 1º, na
  // pos 4096, e o 2º, na 8192); desfeito o pedido, ele volta à saída do G5 também em 2º (vazia: o fim)
  semRascunho();
  {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await abrirOSP(p);
    const painel = await abrirOPedido(p);
    await painel.locator('.cu-pracas [role="radio"]', { hasText: 'G5' }).click();
    await painel.locator('.pedido-classificacao [data-classificacao="alteracao"]').click();
    await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill('jogo final');
    const entregue = painel.locator('.pedido-parecida', { hasText: 'Jogo Final' });
    await entregue.waitFor();
    await entregue.locator('.prod-card').click();
    await painel.getByRole('button', { name: '+ alteração' }).click();
    await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).fill('placar');
    await p.keyboard.press('Enter');
    await painel.locator('.cu-alteracoes li', { hasText: 'PLACAR' }).waitFor();
    chamadasAoTrello.splice(0);
    await painel.getByRole('button', { name: `Juntar a Jogo Final ${dm(0)}` }).click();
    await painel.waitFor({ state: 'detached' });
    const juntou = p.locator('.desfazer', { hasText: 'Juntou' });
    await juntou.waitFor();
    await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
    const doCard = () => chamadasAoTrello.filter((c) => c.startsWith(`PUT /cards/${card(5)} ?idList`));
    assert.deepEqual(doCard(), [`PUT /cards/${card(5)} ?idList=entradaG5&pos=6144`], 'a reaberta vai em 2º na entrada');
    assert.deepEqual(leiturasDaLista(chamadasAoTrello), ['/lists/entradaG5/cards'], 'a reaberta lê a entrada uma vez');
    chamadasAoTrello.splice(0);
    await juntou.getByRole('button', { name: 'Desfazer' }).click();
    await coluna(p, 'G5', 'entregue').locator('.prod-card', { hasText: 'Jogo Final' }).waitFor();
    await p.waitForLoadState('networkidle');
    assert.deepEqual(doCard(), [`PUT /cards/${card(5)} ?idList=saidaG5&pos=bottom`], 'desfeito o pedido, volta em 2º à saída');
    assert.deepEqual(erros, []);
    await ctx.close();
  }
  console.log('ok: #362: a alteração que reabre a Entregue põe o card em 2º na entrada; desfeito o pedido, em 2º na saída');

  // o redator continua pela Fila: sem o "+ pedido"
  db.prepare("UPDATE usuarios SET papel = 'redator' WHERE email = ?").run(LIA);
  {
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await abrirOSP(p);
    assert.equal(await p.getByRole('button', { name: '+ pedido' }).count(), 0, 'o redator não pede arte nas Produções');
    await ctx.close();
  }
  db.prepare("UPDATE usuarios SET papel = 'designer' WHERE email = ?").run(LIA);
}

/* ---------- #289: o rascunho do Pedido avulso que não se perde, e o "+ arte" em sequência ---------- */
/**
 * O Pedido avulso: a Lia escolhe a praça, a Alteração (na cabeça, sem a linha "O pedido"), a atração, a claquete, três
 * alterações seguidas só pelo teclado (o Enter no vazio encerra) e um anexo. Vai a outra tela e volta: o pedido reabre
 * igual. Recarrega: igual. Fechado no ×, não reabre sozinho, e o "+ pedido" o devolve. "Descartar" tira (o desfazer
 * devolve igual); criado, o anexo vai para a Produção e o rascunho some. No card aberto, três artes (a designer) e três
 * alterações (o editor) seguidas só pelo teclado. Sem unha, sem rolar para o lado.
 */
async function oRascunhoDoPedido(navegador, url, db) {
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  db.prepare('DELETE FROM rascunhos_do_pedido').run();
  const unhas = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
  const abrirOSP = async () => {
    await p.locator('.prod-bloco').first().waitFor();
    const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
    if ((await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await sp.click();
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
  };
  const painel = p.getByRole('dialog');
  const claquete = painel.getByRole('textbox', { name: 'A claquete do pedido' });
  /** O pedido como está na tela: a praça, a classificação, a atração, a claquete, as artes e os anexos. */
  const comoEsta = async () => ({
    praca: (await painel.locator('.cu-pracas [role="radio"][aria-checked="true"]').textContent()).trim(),
    classificacao: await painel.locator('.pedido-classificacao [role="radio"][aria-checked="true"]').getAttribute('data-classificacao'),
    atracao: (await painel.locator('.pa-valor').textContent()).trim(),
    claquete: await claquete.inputValue(),
    artes: (await painel.locator('.pa-artes li .pa-arte-nome, .pa-artes li').allTextContents()).length,
    nomes: await painel.locator('.pa-artes li').evaluateAll((l) => l.map((e) => (e.textContent.match(/TROCAR O SELO|NOVA VINHETA|CHROMA FINAL/) ?? [''])[0])),
    anexos: await painel.locator('.cu-anexo:not(.subindo)').evaluateAll((l) => l.map((e) => e.getAttribute('data-anexo') ?? e.textContent.trim())),
  });
  /** Espera o rascunho ser guardado (o instante depois da última mudança). */
  const guardado = () => p.waitForResponse((r) => r.url().endsWith('/api/producoes/pedido/rascunho') && r.request().method() === 'PUT');
  await abrirOSP();
  await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  // a cabeça: a praça, o "Arte nova | Alteração" (sem rótulo) e o prazo; sem a linha "O pedido"
  assert.equal(await painel.locator('.cu-cabeca .cu-linha .pedido-classificacao').count(), 1, 'a classificação na cabeça, na linha da praça e do prazo');
  assert.equal(await painel.locator('#pedido-classificacao, [data-secao="pedido-classificacao"]').count(), 0, 'sem a linha "O pedido"');
  assert.equal(await painel.getByText('O pedido', { exact: true }).count(), 0, 'sem o rótulo "O pedido"');
  assert.equal(await painel.locator('.pedido-classificacao [data-classificacao="nova"]').getAttribute('aria-label'), 'Arte nova');
  assert.equal((await painel.locator('.pedido-classificacao [aria-checked="true"]').innerText()).trim(), 'Arte nova', 'a escolhida com o nome');
  assert.equal((await painel.locator('.pedido-classificacao [aria-checked="false"]').innerText()).trim(), '', 'a outra só no ícone');
  // o pedido: o RJ, a Alteração, a atração e a claquete
  await painel.locator('.cu-pracas [role="radio"]', { hasText: 'RJ' }).click();
  await painel.locator('.pedido-classificacao [data-classificacao="alteracao"]').click();
  await painel.getByRole('button', { name: /Atração/ }).click();
  await painel.locator('.menu-ligar input').fill('domingo');
  await painel.locator('.menu-ligar li', { hasText: 'Domingo Show' }).click();
  await p.waitForFunction(() => /^DOMINGO SHOW/.test(document.querySelector('.pedido-claquete')?.value ?? ''));
  await claquete.fill('DOMINGO SHOW RASCUNHO');
  // três alterações seguidas só pelo teclado: o Enter grava e abre o campo da próxima, com o foco
  await painel.getByRole('button', { name: '+ alteração' }).click();
  for (const nome of ['trocar o selo', 'nova vinheta', 'chroma final']) {
    await p.keyboard.type(nome);
    await p.keyboard.press('Enter');
    await painel.locator('.pa-artes li', { hasText: nome.toUpperCase() }).waitFor();
    assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'O texto da alteração nova', `depois de ${nome}, o foco no campo da próxima`);
    assert.equal(await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).inputValue(), '');
  }
  await capturar(p, '289-pedido-proximo-campo');
  // o Enter no vazio encerra, sem item vazio
  await p.keyboard.press('Enter');
  await painel.getByRole('textbox', { name: 'O texto da alteração nova' }).waitFor({ state: 'detached' });
  assert.equal(await painel.locator('.pa-artes li').count(), 3, 'nenhum item vazio');
  // o anexo sobe na hora
  const soltar = painel.locator('.cu-secao[data-secao="pedido-anexos"] .cu-soltar, #pedido-anexos .cu-soltar').first();
  const [escolha] = await Promise.all([p.waitForEvent('filechooser'), soltar.click()]);
  await escolha.setFiles({ name: 'referencia.pdf', mimeType: 'application/pdf', buffer: PDF_DE_MENTIRA });
  await painel.locator('.cu-anexo:not(.subindo)', { hasText: 'referencia.pdf' }).waitFor();
  await painel.locator('.cu-anexo.subindo').waitFor({ state: 'detached' });
  assert.deepEqual(await unhas(painel), [], 'o pedido sem unha');
  await semRolagemDeLado(p, 'o pedido (#289)');
  await guardado().catch(() => {});
  await p.waitForLoadState('networkidle');
  const antes = await comoEsta();
  assert.deepEqual({ ...antes, anexos: antes.anexos.length }, { praca: 'RJ', classificacao: 'alteracao', atracao: 'Domingo Show', claquete: 'DOMINGO SHOW RASCUNHO', artes: antes.artes, nomes: ['TROCAR O SELO', 'NOVA VINHETA', 'CHROMA FINAL'], anexos: 1 });

  // outra tela, e a volta: reaberto, igual
  await p.evaluate(() => (location.hash = '#/filmes'));
  await p.locator('.prod-pagina').waitFor({ state: 'detached' });
  await p.evaluate(() => (location.hash = '#/designer/producoes'));
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelectorAll('.pedido-avulso .pa-artes li').length === 3);
  assert.deepEqual(await comoEsta(), antes, 'de outra tela, o pedido volta igual');
  // recarregar: reaberto, igual
  await p.reload();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelectorAll('.pedido-avulso .pa-artes li').length === 3);
  assert.deepEqual(await comoEsta(), antes, 'recarregado, o pedido volta igual');
  // a claquete mudada logo antes de recarregar também fica (a saída da página guarda)
  await claquete.fill('DOMINGO SHOW RASCUNHO 2');
  await p.reload();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  // fechado no ×: não reabre sozinho; o "+ pedido" o devolve
  await painel.getByRole('button', { name: 'Fechar o pedido' }).click();
  await painel.waitFor({ state: 'detached' });
  await p.reload();
  await abrirOSP();
  await p.waitForLoadState('networkidle');
  assert.equal(await painel.count(), 0, 'fechado no ×, não reabre sozinho');
  // a gravação do reaberto sai 400 ms depois de abrir: a espera começa antes do clique (#344: a tela mais ocupada
  // gravava antes de a espera começar, e o passo esperava 30 s por uma resposta que já tinha vindo)
  const guardouAberto = p.waitForResponse((r) => r.url().endsWith('/api/producoes/pedido/rascunho') && r.request().method() === 'PUT');
  await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  assert.equal((await comoEsta()).praca, 'RJ', 'o "+ pedido" devolve o rascunho, com a praça dele');
  // reaberto pelo "+ pedido", volta a reabrir sozinho se a pessoa sai com ele aberto
  await guardouAberto;
  await p.evaluate(() => (location.hash = '#/filmes'));
  await p.locator('.prod-pagina').waitFor({ state: 'detached' });
  await p.evaluate(() => (location.hash = '#/designer/producoes'));
  await painel.locator('.pedido-avulso .cu-pracas').waitFor({ timeout: 10000 });
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  // descartar: some; o desfazer devolve igual
  await painel.getByRole('button', { name: 'Descartar' }).click();
  await painel.waitFor({ state: 'detached' });
  await p.locator('.desfazer', { hasText: 'Descartou o pedido' }).getByRole('button', { name: 'Desfazer' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  await p.waitForFunction(() => document.querySelector('.pedido-claquete')?.value === 'DOMINGO SHOW RASCUNHO 2');
  assert.deepEqual(await comoEsta(), { ...antes, claquete: 'DOMINGO SHOW RASCUNHO 2' }, 'o desfazer do descarte devolve igual');
  // criado: o anexo vai para a Produção, e o rascunho some
  await painel.getByRole('button', { name: 'Criar card novo' }).click();
  await painel.waitFor({ state: 'detached' });
  await p.locator('.desfazer', { hasText: 'Criou o card' }).waitFor();
  const criada = db.prepare("SELECT id FROM producoes WHERE claquete = 'DOMINGO SHOW RASCUNHO 2'").get();
  assert.ok(criada, 'a Produção nasceu');
  assert.equal(db.prepare("SELECT count(*) AS n FROM anexos WHERE tipo = 'card' AND chave = ? AND tirado_em IS NULL").get(criada.id).n, 1, 'o anexo foi para a Produção');
  assert.equal(db.prepare('SELECT count(*) AS n FROM rascunhos_do_pedido').get().n, 0, 'o rascunho sumiu');
  await p.reload();
  await abrirOSP();
  await coluna(p, 'SP', 'entrada').getByRole('button', { name: '+ pedido' }).click();
  await painel.locator('.pedido-avulso .cu-pracas').waitFor();
  assert.equal(await claquete.inputValue(), '', 'o pedido novo começa vazio');
  await p.keyboard.press('Escape');
  await painel.waitFor({ state: 'detached' });
  assert.deepEqual(erros, []);
  await ctx.close();

  // no card aberto: três artes (a designer) e três alterações (o editor) seguidas só pelo teclado
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  for (const [email, botao, campo, nomes] of [[LIA, '+ arte', 'O nome da arte nova', ['abertura um', 'abertura dois', 'abertura tres']], [EDU, '+ alteração', 'O texto da alteração nova', ['ajuste um', 'ajuste dois', 'ajuste tres']]]) {
    const o = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email });
    await o.p.locator('.prod-bloco').first().waitFor();
    const sp = o.p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) await sp.click();
    await cardDe(o.p, 'Festa na Praça').locator('.prod-claquete').click();
    const card = o.p.getByRole('dialog');
    await card.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    await o.p.waitForLoadState('networkidle');
    // a seção das alterações pode começar fechada (a escolha guardada)
    const secao = card.locator(`.cu-secao[data-secao="${email === EDU ? 'alteracoes' : 'artes'}"]`);
    if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
    const mais = secao.getByRole('button', { name: botao, exact: true });
    await mais.scrollIntoViewIfNeeded();
    await mais.click();
    for (const nome of nomes) {
      await o.p.keyboard.type(nome);
      await o.p.keyboard.press('Enter');
      assert.equal(await o.p.evaluate(() => document.activeElement?.getAttribute('aria-label')), campo, `${email}: depois de ${nome}, o foco no campo da próxima`);
    }
    for (const nome of nomes) await card.locator('.pa-artes li', { hasText: nome.toUpperCase() }).waitFor();
    await o.p.waitForLoadState('networkidle');
    for (const nome of nomes) assert.equal(await card.locator('.pa-artes li', { hasText: nome.toUpperCase() }).count(), 1, `${email}: ${nome} uma vez, depois das respostas`);
    await o.p.keyboard.press('Escape');
    await card.getByRole('textbox', { name: campo }).waitFor({ state: 'detached' });
    assert.ok(await card.count(), `${email}: o Esc encerra o campo sem fechar o card`);
    assert.deepEqual(o.erros, []);
    await o.ctx.close();
  }
  console.log('ok: #289: o rascunho do pedido volta igual (outra tela, recarregar, o +pedido, o desfazer do descartar), o anexo vai para a Produção, e três itens seguidos só pelo teclado no pedido e no card aberto (designer e editor)');
}

/**
 * As capturas do #289 (antes e depois): o Pedido avulso (a cabeça com a classificação, a lista com o campo do próximo
 * item aberto) e o card aberto com o campo do próximo item, nas visões designer (a Lia, as artes) e editor (o Edu, as
 * alterações), no computador e no celular, no claro e no escuro, e o lado a lado no computador claro. Com ANTES=1, o
 * código de antes (o campo fecha a cada item: o "+" é clicado de novo). As capturas em FOTOS_289.
 */
async function asFotosDo289(navegador, url, db) {
  const PASTA = process.env.FOTOS_289;
  const ANTES = process.env.ANTES === '1';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', devices['iPhone 13']],
  ];
  /** Dois itens pelo "+" e o campo do próximo aberto (antes, o "+" de novo a cada item). */
  const doisEOProximo = async (p, lugar, botao, nomes) => {
    const mais = lugar.getByRole('button', { name: botao, exact: true });
    await mais.scrollIntoViewIfNeeded();
    await mais.click();
    for (const nome of nomes) {
      await p.keyboard.type(nome);
      await p.keyboard.press('Enter');
      await lugar.locator('.pa-artes li', { hasText: nome.toUpperCase() }).waitFor();
      if (ANTES) await mais.click();
    }
    await p.waitForLoadState('networkidle');
    await lugar.locator('.pa-nova-arte-campo input').scrollIntoViewIfNeeded();
  };
  let n = 0;
  for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        // o Pedido avulso
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.prod-bloco').first().waitFor();
          const kanban = p.locator('.prod-visualizacao [data-visualizacao="kanban"]');
          if (tela === 'computador' && (await kanban.count()) && (await kanban.getAttribute('aria-checked')) !== 'true') await kanban.click();
          // um pedido que tenha ficado de outra captura sai (o rascunho por pessoa)
          try {
            db.prepare('DELETE FROM rascunhos_do_pedido').run();
          } catch {
            /* antes do #289, não havia rascunho guardado */
          }
          const botao = p.getByRole('button', { name: '+ pedido' }).first();
          await botao.scrollIntoViewIfNeeded();
          await botao.click();
          const painel = p.getByRole('dialog');
          await painel.locator('.pedido-avulso .cu-pracas, .pedido-avulso .cu-praca').first().waitFor();
          // o crescer do card (só as animações que acabam: o "guardando…" gira sem fim)
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(`DOMINGO SHOW CHROMA ${++n}`);
          const alteracao = funcao === 'editor';
          await doisEOProximo(p, painel, alteracao ? '+ alteração' : '+ arte', alteracao ? ['trocar o selo', 'tirar a data'] : ['chroma 1', 'chroma 2']);
          await capturarOCardEm(p, join(PASTA, `${funcao}-pedido-${nome}.png`));
          await p.keyboard.press('Escape');
          await painel.locator('.pa-nova-arte-campo').waitFor({ state: 'detached' });
          await p.keyboard.press('Escape');
          await painel.waitFor({ state: 'detached' });
          await p.waitForLoadState('networkidle');
          await ctx.close();
        }
        // o card aberto
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.prod-bloco').first().waitFor();
          const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
          if (await sp.count()) await sp.click();
          const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
          await festa.scrollIntoViewIfNeeded();
          await festa.click();
          const card = p.getByRole('dialog');
          await card.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          // o crescer do card (só as animações que acabam: o "guardando…" gira sem fim)
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await p.waitForLoadState('networkidle');
          const secao = card.locator(`.cu-secao[data-secao="${funcao === 'editor' ? 'alteracoes' : 'artes'}"]`);
          if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
          await doisEOProximo(p, secao, funcao === 'editor' ? '+ alteração' : '+ arte', funcao === 'editor' ? [`ajuste ${++n}`, `ajuste ${++n}`] : [`abertura ${++n}`, `abertura ${++n}`]);
          await capturarOCardEm(p, join(PASTA, `${funcao}-card-${nome}.png`));
          await ctx.close();
        }
      }
  for (const peca of ['pedido', 'card']) await ladoALado(navegador, PASTA, `${peca}-computador-claro`, [`designer-${peca}-computador-claro`, `editor-${peca}-computador-claro`]);
}

/**
 * #295, #403: a linha do tempo do card aberto, a E do #400, com 19 eventos na Festa. Recolhida de início (abrir não fica
 * guardado), só a última ação, sem a faixa de quem mexeu. Aberta: a conta e o agrupamento (o `SeletorComIcones`) no
 * rótulo; a faixa de quem mexeu, com o número de ações de cada pessoa e a automação do Trello por último; os grupos por
 * etapa (a mais nova aberta), com a bolinha na cor da pessoa, o nome e o quando à esquerda e a ação à direita; as duas
 * ações seguidas da automação dobradas em "fez 2 mudanças", que abre no clique; o toque numa pessoa filtra só ela ("só
 * Dora · todos"); o agrupar por data (Hoje, Ontem…), lembrado por pessoa (fica depois de recarregar). A designer e o
 * editor, no computador, no tablet e no celular, no claro e no escuro, sem unha, sem check verde e sem vazar. Com FOTOS_295=pasta,
 * as capturas (com ANTES=1, só as capturas, do código de antes).
 */
async function aLinhaDoTempo(navegador, url, db) {
  const PASTA = process.env.FOTOS_295 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  // os 19 eventos da Festa (fictícios), de agora a duas semanas atrás; o mais novo é o do pedido avulso, o mais longo. A
  // Dora pega na Entrada, o card vai para a produção, e a automação do Trello (um app) faz duas mudanças seguidas
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  db.prepare('DELETE FROM eventos WHERE producao_id = ?').run(festaId);
  const MIN = 60_000;
  const DORA = ['dora@e2e.test', 'Dora Lima'];
  const AUTO = ['membro-do-token', 'Dono do Token', 'Butler'];
  const EVENTOS = [
    [14 * DIA, 'criada', null, null, null, []],
    [13 * DIA, 'designer-entrou', null, null, 'Lia Moraes'],
    [12 * DIA + 60 * MIN, 'designer-entrou', null, null, 'Dora Lima', DORA],
    [12 * DIA, 'campo', 'praca', null, 'SP'],
    [9 * DIA, 'arte-marcada', null, null, 'HOJE'],
    [8 * DIA, 'campo', 'complexidade', null, 'ALTA'],
    [5 * DIA, 'anexo-incluido', null, null, 'referencia-do-cenario.png'],
    [4 * DIA, 'arte-desmarcada', null, 'HOJE', null],
    [3 * DIA, 'campo', 'descricao', '', 'texto'],
    [2 * DIA + 60 * MIN, 'etapa', null, 'entrada', 'produzindo', []],
    [2 * DIA, 'designer-entrou', null, null, 'Caio Prates'],
    [DIA + 3 * 60 * MIN, 'designer-saiu', null, 'Caio Prates', null],
    [DIA, 'arte-incluida', null, null, 'AMANHÃ'],
    [3 * 60 * MIN, 'campo', 'descricao', 'texto', 'texto novo'],
    [60 * MIN, 'arte-marcada', null, null, 'HOJE'],
    [31 * MIN, 'etiqueta', 'EM APROVAÇÃO', null, 'posta', AUTO],
    [30 * MIN, 'etiqueta', 'URGENTE', null, 'posta', AUTO],
    [20 * MIN, 'fogo', 'HOJE', '1', '3'],
    [MIN, 'pedido', 'criado', null, 'arte'],
  ];
  const inserir = db.prepare('INSERT INTO eventos (id, producao_id, tipo, campo, antes, depois, quem_id, quem_nome, quando, anotado_em, app_do_trello) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  EVENTOS.forEach(([ha, tipo, campo, antes, depois, quem = [LIA, 'Lia Moraes']], i) => {
    const quando = new Date(agora - ha).toISOString();
    inserir.run(`ev-e2e-295-${i}`, festaId, tipo, campo, antes, depois, quem[0] ?? null, quem[1] ?? null, quando, quando, quem[2] ?? null);
  });
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['tablet', { viewport: { width: 820, height: 1180 } }],
    ['celular', devices['iPhone 13']],
  ];
  const unhasEm = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const abrirAFesta = async (p) => {
    await p.locator('.prod-bloco').first().waitFor();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) await sp.click();
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await festa.scrollIntoViewIfNeeded();
    await festa.click();
    const painel = p.getByRole('dialog');
    await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
    await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
    await p.waitForLoadState('networkidle');
    return painel;
  };
  for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const primeira = funcao === 'designer' && tela === 'computador' && tema === 'light';
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, ...(PASTA ? { deviceScaleFactor: 2 } : {}) }, '#/designer/producoes', { email });
        let painel = await abrirAFesta(p);
        const botao = painel.getByRole('button', { name: 'Linha do tempo' });
        // #441: recolhida, no pé do card (o rótulo e a última ação); aberta, a caixa dela
        let secao = painel.locator('.cu-pe-tempo');
        // recolhida: só a última ação, inteira, sem a faixa de quem mexeu (nem a conta e o agrupar)
        if ((await botao.getAttribute('aria-expanded')) === 'true') await botao.click();
        await painel.locator('.cu-gaveta:not(.aberta)').waitFor({ state: 'attached' });
        await p.waitForTimeout(350);
        if (!ANTES) {
          const resumo = secao.locator('.cu-resumo');
          assert.equal(await resumo.locator('.lt-item').count(), 1, `${nome}: recolhida, uma ação só`);
          assert.equal(await resumo.locator('.cu-tempo-texto').innerText(), 'criou o card pelo pedido avulso (arte nova)', `${nome}: recolhida, a última ação`);
          assert.equal(await resumo.locator('.cu-bolinha').innerText(), 'LM', `${nome}: a bolinha das iniciais`);
          assert.equal(await secao.locator('.lt-faixa').count(), 0, `${nome}: recolhida, sem a faixa de quem mexeu`);
          assert.equal(await secao.locator('.lt-agrupar').count(), 0, `${nome}: recolhida, sem o agrupar`);
          // #441: sem espaço (e sempre no celular), só a bolinha e o que fez, cortado com "…" e inteiro no title (a única
          // exceção à regra de nada cortar); com espaço, quem fez à esquerda, o quando embaixo e a ação inteira
          const compacta = await secao.evaluate((e) => e.classList.contains('compacta'));
          assert.equal(compacta, tela === 'celular', `${nome}: compacta só sem espaço`);
          if (compacta) assert.equal(await resumo.getAttribute('title'), 'criou o card pelo pedido avulso (arte nova)', `${nome}: compacta, a ação inteira no title`);
          else {
            assert.match(await resumo.locator('.lt-nome').innerText(), /^Lia Moraes$/, `${nome}: quem fez, à esquerda`);
            assert.match(await resumo.locator('time').innerText(), /^(hoje|ontem) \d\d:\d\d$/, `${nome}: o quando embaixo do nome`);
            const cortado = await resumo.evaluate((e) => e.scrollWidth > e.clientWidth + 1 || [...e.querySelectorAll('*')].some((f) => f.scrollWidth > f.clientWidth + 1 && getComputedStyle(f).overflow === 'hidden'));
            assert.equal(cortado, false, `${nome}: a última ação inteira, sem "…"`);
          }
        }
        await secao.scrollIntoViewIfNeeded();
        if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-recolhida.png`));
        // #349: recolhida de início, sempre (abrir não fica guardado)
        assert.equal(await botao.getAttribute('aria-expanded'), 'false', `${nome}: a linha do tempo vem recolhida`);
        await abrirOTempo(painel);
        await p.waitForTimeout(400);
        secao = painel.locator('.cu-tempo-caixa');
        if (!ANTES) {
          // o agrupar por etapa no rótulo (#408: sem o número solto do total, que ficava acima do seletor; cada grupo tem a
          // conta dele); a faixa: a Lia (14: também a praça e a complexidade, #403), a Dora (1) e a automação por último (2)
          assert.equal(await secao.locator('.cu-rotulo .lt-conta').count(), 0, `${nome}: sem o número solto no rótulo`);
          assert.equal(await secao.locator('.lt-agrupar [aria-checked="true"]').getAttribute('data-agrupar'), 'etapa', `${nome}: por etapa, o padrão`);
          const faixa = await secao.locator('.lt-faixa .lt-pessoa').evaluateAll((bs) => bs.map((b) => [b.getAttribute('title'), b.classList.contains('automacao')]));
          assert.deepEqual(faixa, [['Lia Moraes: 14', false], ['Dora Lima: 1', false], ['automação do Trello: 2', true]], `${nome}: a faixa de quem mexeu (${JSON.stringify(faixa)})`);
          // por etapa: Produzindo (aberta) e Entrada (fechada, com as bolinhas e a conta)
          const grupos = await secao.locator('.lt-grupo').evaluateAll((gs) => gs.map((g) => [g.dataset.grupo, g.querySelector('.lt-cab').getAttribute('aria-expanded'), g.querySelector('.lt-cab .lt-conta').textContent, !!g.querySelector('.lt-cab .bolinha-estado')]));
          assert.deepEqual(grupos, [['produzindo', 'true', '10', true], ['entrada', 'false', '9', true]], `${nome}: os grupos por etapa (${JSON.stringify(grupos)})`);
          // as duas da automação dobradas: "fez 2 mudanças", discreta (a bolinha de 16 px, sem iniciais)
          const produzindo = secao.locator('.lt-grupo[data-grupo="produzindo"]');
          const dobra = produzindo.getByRole('button', { name: 'fez 2 mudanças' });
          await dobra.waitFor();
          const mini = await produzindo.locator('.lt-item.automacao .lt-mini').first().boundingBox();
          assert.ok(Math.abs(mini.width - 16) <= 0.5, `${nome}: a bolinha da automação, 16 px (${mini.width})`);
          // cada evento: a bolinha, o nome e o quando à esquerda; a ação à direita
          const lados = await produzindo.locator('.lt-item').evaluateAll((is) => is.map((i) => { const q = i.querySelector('.lt-quem').getBoundingClientRect(); const a = i.querySelector('.lt-acao').getBoundingClientRect(); return [q.right <= a.left + 1, Math.abs(q.top - a.top) < 8]; }));
          assert.ok(lados.length === 9 && lados.every(([d, t]) => d && t), `${nome}: quem à esquerda, a ação à direita (${JSON.stringify(lados)})`);
          // a bolinha na cor da pessoa (a cu-bolinha do card)
          const cores = await produzindo.locator('.lt-quem > .cu-bolinha:not(.lt-sem)').evaluateAll((bs) => [...new Set(bs.map((b) => getComputedStyle(b).backgroundColor))]);
          assert.equal(cores.length, 1, `${nome}: a Lia, numa cor só (${cores})`);
          assert.notEqual(cores[0], 'rgba(0, 0, 0, 0)', `${nome}: a bolinha pintada`);
          await dobra.click();
          await produzindo.locator('.lt-item.automacao', { hasText: 'pôs a etiqueta URGENTE' }).waitFor();
          assert.equal(await produzindo.locator('.lt-item.automacao').evaluateAll((is) => is.filter((i) => !i.closest('.saindo')).length), 2, `${nome}: aberta, as duas da automação`);
          await p.waitForTimeout(400);
          // nada vaza, sem unha, sem check verde
          assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
          assert.deepEqual(await checksVerdes(p), [], `${nome}: nenhum check verde`);
          assert.deepEqual(await unhasEm(painel), [], `${nome}: nenhuma unha`);
          const vazam = await secao.evaluate((s) => { const r = s.getBoundingClientRect(); return [...s.querySelectorAll('.lt *')].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).map((e) => e.className); });
          assert.deepEqual(vazam, [], `${nome}: nada vaza da linha do tempo`);
          await semRolagemDeLado(p, nome);
          await painel.locator('.cu-pe-tempo').scrollIntoViewIfNeeded();
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-aberta.png`));
          // o filtro: só a Dora; os grupos sem ela somem; "todos" volta
          await secao.getByRole('button', { name: 'Só Dora Lima: 1' }).click();
          await secao.locator('.lt-filtro', { hasText: 'só Dora' }).waitFor();
          assert.deepEqual(await secao.locator('.lt-grupo').evaluateAll((gs) => gs.map((g) => g.dataset.grupo)), ['entrada'], `${nome}: filtrada, só a Entrada`);
          await secao.locator('.lt-grupo[data-grupo="entrada"] .lt-cab').click();
          await secao.locator('.lt-grupo[data-grupo="entrada"] .lt-item[data-card$="|Dora Lima pegou"]').waitFor();
          await p.waitForTimeout(450);
          assert.equal(await secao.locator('.lt-grupo[data-grupo="entrada"] .lt-lista > li').evaluateAll((ls) => ls.filter((l) => !l.classList.contains('saindo')).length), 1, `${nome}: filtrada, só a ação da Dora`);
          if (PASTA && tela === 'computador') await capturarOCardEm(p, join(PASTA, `${nome}-filtrada.png`));
          await secao.getByRole('button', { name: 'todos' }).click();
          await secao.locator('.lt-filtro').waitFor({ state: 'detached' });
          // por data: Hoje primeiro, aberto; a escolha fica guardada (na primeira, confere depois de recarregar)
          await secao.locator('.lt-agrupar [data-agrupar="data"]').click();
          await secao.locator('.lt-grupo[data-grupo] .lt-cab b', { hasText: /^Hoje$/ }).waitFor();
          assert.equal(await secao.locator('.lt-grupo').first().locator('.lt-cab').getAttribute('aria-expanded'), 'true', `${nome}: por data, hoje aberto`);
          assert.equal(await secao.locator('.lt-grupo .lt-cab .bolinha-estado').count(), 0, `${nome}: por data, sem a bolinha da etapa`);
          if (PASTA && tela === 'computador') await capturarOCardEm(p, join(PASTA, `${nome}-por-data.png`));
          if (primeira) {
            await p.waitForLoadState('networkidle');
            await p.reload();
            painel = await abrirAFesta(p);
            await abrirOTempo(painel);
            assert.equal(await painel.locator('.lt-agrupar [aria-checked="true"]').getAttribute('data-agrupar'), 'data', `${nome}: o agrupar por data ficou guardado`);
          }
          // de volta ao padrão (a preferência é por pessoa: as próximas começam por etapa)
          await painel.locator('.lt-agrupar [data-agrupar="etapa"]').click();
          await p.waitForLoadState('networkidle');
          await p.waitForTimeout(300);
          assert.deepEqual(erros, [], `${nome}: sem erros`);
        } else {
          await painel.locator('.cu-pe-tempo').scrollIntoViewIfNeeded();
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}-aberta.png`));
        }
        await ctx.close();
      }
  if (PASTA) for (const estado of ['recolhida', 'aberta']) for (const tela of ['computador', 'tablet', 'celular']) for (const tema of ['claro', 'escuro']) await ladoALado(navegador, PASTA, `${tela}-${tema}-${estado}`, [`designer-${tela}-${tema}-${estado}`, `editor-${tela}-${tema}-${estado}`]);
  if (!ANTES) console.log('ok: a linha do tempo do card aberto (#295, #403): recolhida de início com só a última ação; aberta, a conta, a faixa de quem mexeu, os grupos por etapa e por data (lembrado), o filtro por pessoa e a dobra da automação; designer e editor, computador e celular, claro e escuro');
}

async function aConversa(navegador, url, db, api, chamadasAoTrello) {
  const agoraIso = new Date().toISOString();
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  db.prepare('UPDATE usuarios SET visto_em = ? WHERE email = ?').run(agoraIso, LIA);
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  db.prepare('DELETE FROM conversa_do_card WHERE producao = ?').run(festaId);
  const antesNoTrello = chamadasAoTrello.length;
  const unhas = (el) => el.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  const abrirAFesta = async (p, tocar = (l) => l.click()) => {
    await p.locator('.prod-bloco').first().waitFor();
    const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
    if (await sp.count()) {
      await tocar(sp);
      await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
    }
    const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
    await festa.scrollIntoViewIfNeeded();
    await tocar(festa);
    await p.getByRole('dialog').locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
  };

  // a Lia, no computador: o balão com 0, o painel ao lado do card
  const lia = await abrir(navegador, url, { viewport: { width: 1440, height: 900 } }, '#/designer/producoes', { email: LIA });
  await abrirAFesta(lia.p);
  const balao = lia.p.locator('.cu-conversa');
  await balao.waitFor();
  assert.equal(await balao.locator('.cu-conversa-n').textContent(), '0');
  assert.equal(await lia.p.locator('.conversa-do-card').count(), 0, 'sem novidade, o painel começa fechado');
  await balao.click();
  const painel = lia.p.locator('.conversa-do-card');
  await painel.waitFor();
  await lia.p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
  await lia.p.waitForTimeout(300);
  const [caixaDoCard, caixaDoPainel] = await Promise.all([lia.p.locator('.card-aberto').boundingBox(), painel.boundingBox()]);
  assert.ok(Math.abs(caixaDoPainel.width - 360) <= 1, `o painel de 360 px (${JSON.stringify(caixaDoPainel)})`);
  assert.ok(caixaDoPainel.x >= caixaDoCard.x + caixaDoCard.width && caixaDoPainel.x + caixaDoPainel.width <= 1440, `o painel ao lado do card, sem cobrir (${JSON.stringify([caixaDoCard, caixaDoPainel])})`);
  assert.match(await painel.textContent(), /fica só no PROMeiro/);
  // a menção com @: o autocompletar acha o Edu
  const escrever = painel.locator('.conversa-pe').getByRole('textbox', { name: 'O seu comentário' });
  await escrever.click();
  await escrever.pressSequentially('@Edu');
  await painel.locator('.mencao-lista li', { hasText: 'Edu Lopes' }).waitFor();
  await lia.p.keyboard.press('Enter');
  await escrever.pressSequentially('as bases já estão no EDIT RJ?');
  // Shift+Enter quebra a linha; Enter envia
  await lia.p.keyboard.press('Shift+Enter');
  await escrever.pressSequentially('Começo pelo QR code.');
  assert.match(await escrever.inputValue(), /\n/);
  await lia.p.keyboard.press('Enter');
  const meu = painel.locator('.conversa-fio').first();
  await meu.locator('.comentario-mencao', { hasText: '@Edu Lopes' }).waitFor();
  assert.match(await meu.locator('.comentario-papel').textContent(), /^design · /);
  await capturar(lia.p, '246-conversa-designer-computador-claro');
  // fecha o painel: o card volta ao meio
  await painel.getByRole('button', { name: 'Fechar a conversa' }).click();
  await painel.waitFor({ state: 'detached' });

  // o Edu: a bolinha nas Produções do topo leva ao card com a conversa aberta
  const edu = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }, '#/designer/producoes', { email: EDU });
  const aviso = edu.p.locator('.caminhos-do-topo a.topo-producoes .caminho-aviso');
  await aviso.waitFor();
  assert.match(await edu.p.locator('.caminhos-do-topo a.topo-producoes').getAttribute('aria-label'), /chamaram você na conversa de Festa na Praça/);
  await edu.p.locator('.caminhos-do-topo a.topo-producoes').click();
  const painelDoEdu = edu.p.locator('.conversa-do-card');
  await painelDoEdu.waitFor();
  await painelDoEdu.locator('.conversa-fio.novo').waitFor();
  assert.match(await painelDoEdu.locator('.conversa-desde').textContent(), /1 novo desde a sua última visita/);
  // o Edu não edita nem apaga o da Lia
  assert.equal(await painelDoEdu.getByRole('button', { name: 'Editar o comentário' }).count(), 0);
  assert.equal(await painelDoEdu.getByRole('button', { name: 'Apagar o comentário' }).count(), 0);
  await aviso.waitFor({ state: 'detached' });
  await painelDoEdu.getByRole('button', { name: 'responder' }).click();
  await painelDoEdu.getByRole('textbox', { name: 'A sua resposta' }).fill('Já estão, pode pegar.');
  await edu.p.keyboard.press('Enter');
  const resposta = painelDoEdu.locator('.conversa-resposta');
  await resposta.waitFor();
  assert.match(await resposta.locator('.comentario-papel').textContent(), /^edição · /);
  // o balão da pessoa: o nome e o lugar da foto
  await painelDoEdu.locator('.conversa-fio > .comentario-item .conversa-pessoa').first().click();
  await edu.p.locator('.cu-balao-pessoa', { hasText: 'Lia Moraes' }).waitFor();
  await edu.p.keyboard.press('Escape');
  await edu.p.locator('.cu-balao-pessoa').waitFor({ state: 'detached' });
  assert.deepEqual(await unhas(painelDoEdu), [], 'nada de unha no painel');
  assert.deepEqual(await checksVerdes(edu.p), [], 'nada de check verde');
  await capturar(edu.p, '246-conversa-editor-computador-escuro');

  // a Lia, com o painel fechado: a resposta chega, o balão sacode e mostra "1 novo" (não a bolinha da etapa)
  const novos = balao.locator('.cu-conversa-novos');
  await novos.waitFor({ timeout: 10000 });
  assert.equal(await novos.textContent(), '1 novo');
  assert.ok(Number(await balao.getAttribute('data-sacudidas')) >= 1, 'o balão sacudiu');
  assert.equal(await balao.locator('.bolinha-estado, .bolinha-aviso').count(), 0, 'o aviso de novo não é uma bolinha');
  await capturar(lia.p, '246-balao-com-novo-computador-claro');
  await balao.click();
  await painel.waitFor();
  await painel.locator('.conversa-resposta', { hasText: 'Já estão, pode pegar.' }).waitFor();
  // editar o dela: a marca "editado"
  await meu.locator('> .comentario-item').getByRole('button', { name: 'Editar o comentário' }).click();
  const editar = meu.getByRole('textbox', { name: 'O comentário editado' });
  await editar.fill('@Edu Lopes as bases já estão no EDIT RJ? Começo pela vinheta.');
  await lia.p.keyboard.press('Enter');
  await meu.locator('> .comentario-item .comentario-editado').waitFor();
  assert.match(await meu.locator('> .comentario-item .comentario-texto').textContent(), /vinheta/);
  // apagar: a caixinha do desfazer devolve
  // #261, as vagas: o comentário apagado fecha o espaço aos poucos; o desfazer o abre de novo
  const apagou = await movimentoDaVaga(lia.p, {
    item: '.conversa-fio',
    acao: () => meu.locator('> .comentario-item').getByRole('button', { name: 'Apagar o comentário' }).click(),
    filmar: GRAVACOES ? join(GRAVACOES, 'card-conversa-apagar') : '',
  });
  assert.deepEqual(vagaSemSalto(apagou), [], '#261, o comentário apagado na conversa do card');
  await painel.locator('.conversa-fio').waitFor({ state: 'detached' });
  await lia.p.locator('.desfazer', { hasText: 'Apagou o comentário' }).waitFor();
  const voltou = await movimentoDaVaga(lia.p, {
    item: '.conversa-fio',
    acao: () => lia.p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click(),
    filmar: GRAVACOES ? join(GRAVACOES, 'card-conversa-desfazer') : '',
  });
  assert.deepEqual(vagaSemSalto(voltou), [], '#261, o comentário que volta pelo desfazer');
  await painel.locator('.conversa-resposta', { hasText: 'Já estão' }).waitFor();
  await capturar(lia.p, '246-editado-e-desfeito-computador-claro');
  assert.deepEqual(lia.aoTrello, [], 'nada vai ao Trello pelo navegador (a Lia)');
  assert.deepEqual(edu.aoTrello, [], 'nada vai ao Trello pelo navegador (o Edu)');
  // (abrir o card só lê o checklist dele, #255)
  assert.deepEqual(chamadasAoTrello.slice(antesNoTrello).filter((c) => !ehLeituraDoChecklist(c)), [], 'nada vai ao Trello pelo servidor');
  assert.deepEqual(lia.erros, []);
  assert.deepEqual(edu.erros, []);
  await lia.ctx.close();
  await edu.ctx.close();

  // o tablet (a metade direita) e o celular (a tela toda, com o voltar para o card), no claro e no escuro
  for (const [tela, opcoes] of [['tablet', devices['iPad Mini']], ['celular', devices['iPhone 13']]])
    for (const tema of ['light', 'dark']) {
      const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: LIA });
      // #307: as ferramentas da cabeça (as pílulas do #285 e a Campanha) quebram dentro da página, sem rolar de lado
      // (no aparelho de toque, a página larga demais alarga a janela, o innerWidth junto: a régua é a largura do aparelho)
      await p.locator('.prod-filtros .cfg-filtro').last().waitFor();
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `307-cabeca-${nome}.png`) });
      const larga = await p.evaluate(() => document.documentElement.scrollWidth);
      assert.ok(larga <= p.viewportSize().width + 1, `${nome}: as Produções da designer sem rolar de lado (${larga}px numa tela de ${p.viewportSize().width}px)`);
      await abrirAFesta(p, (l) => l.tap());
      await p.locator('.cu-conversa').tap();
      const lado = p.locator('.conversa-do-card');
      await lado.waitFor();
      await p.waitForTimeout(300);
      const caixa = await lado.boundingBox();
      const largura = p.viewportSize().width;
      if (tela === 'tablet') assert.ok(Math.abs(caixa.x - largura / 2) <= 1 && Math.abs(caixa.x + caixa.width - largura) <= 1, `${nome}: a metade direita (${JSON.stringify(caixa)})`);
      else {
        assert.ok(caixa.x <= 1 && Math.abs(caixa.width - largura) <= 1, `${nome}: a tela toda (${JSON.stringify(caixa)})`);
        await semRolagemDeLado(p, `${nome}: a conversa`);
      }
      // a janela só (o painel é fixo: a página inteira o poria no meio)
      if (CAPTURAS) await p.screenshot({ path: join(CAPTURAS, `246-conversa-${nome}.png`) });
      if (tela === 'celular') {
        await lado.getByRole('button', { name: 'Card' }).tap();
        await lado.waitFor({ state: 'detached' });
        await p.getByRole('dialog').locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
      }
      assert.deepEqual(erros, []);
      await ctx.close();
    }

  // com o movimento reduzido, não sacode (a Lia tem um novo do Edu)
  const r = await fetch(`${api}/producoes/${encodeURIComponent(festaId)}/conversa`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': EDU, 'content-type': 'application/json' }, body: JSON.stringify({ texto: 'Mais uma: a trilha chega amanhã.' }) });
  assert.equal(r.status, 201, 'o Edu comenta pela API');
  const parado = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' }, '#/designer/producoes', { email: LIA });
  await abrirAFesta(parado.p);
  await parado.p.locator('.conversa-do-card').waitFor();
  assert.ok(Number(await parado.p.locator('.cu-conversa').getAttribute('data-sacudidas')) >= 1, 'há novidade: o painel abriu sozinho');
  assert.equal(await parado.p.locator('.cu-conversa').evaluate((e) => e.getAnimations().length), 0, 'com o movimento reduzido, não sacode');
  assert.deepEqual(parado.erros, []);
  await parado.ctx.close();
  console.log('ok: a conversa do card (#246): o painel nos três aparelhos, a menção com o aviso no topo, a resposta, a sacudida e o "1 novo", editar e apagar com desfazer, e nada no Trello');
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  // o cadastro de designers (fictício): a Lia, com o e-mail e o id do membro no Trello
  // #160: o Caio (fictício), para atribuir no card aberto; e as atrações do cadastro, para a busca
  const DESIGNERS = [
    { id: 'recDesignerE2e', fields: { designer: 'Lia Moraes', email: LIA, designer_ID: 'membroLia', status: 'ativo' } },
    { id: 'recDesignerCaioE2e', fields: { designer: 'Caio Prates', email: 'caio.prates@exemplo.com', designer_ID: 'membroCaio', status: 'ativo' } },
  ];
  const ATRACOES = [
    { id: 'recAtrE2e1', fields: { atracao: 'Domingo Show', categoria: 'Variedades' } },
    // #233: as pastas da atração no cadastro (a saída e o projeto do card aberto universal); servidor inventado
    { id: 'recAtrE2e2', fields: { atracao: 'Festa na Praça', categoria: 'Shows', output_win: '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTA NA PRAÇA', projeto_win: '\\\\arte-ficticia\\PROMO\\PROJETOS\\FESTA NA PRAÇA' } },
  ];
  // #281: as keys das atrações (o cadastrar do card grava a atração e a key do nome)
  const teable = teableFalso({ ARTE_producao: 'arte_e2e', designers: 'designers_e2e', atracoes: 'atracoes_e2e', projetos: 'projetos_e2e', KEY_atracoes: 'keys_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, atracoes: ATRACOES, projetos: PROJETOS, KEY_atracoes: [] } });
  const CADASTRO_DAS_ATRACOES = { TEABLE_CADASTRO: 'tblFalso_bseFalso_atracoes', TEABLE_ATRACOES: 'tblFalso_bseFalso_KEY_atracoes' };
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  // o Trello de mentira só aceita escrita nos cards (#110): o que o servidor pede fica anotado; a leitura falha; o card
  // do Show da Noite recusa (para a tela desfazer)
  const chamadasAoTrello = [];
  const naPrioridade = [];
  // #112: o Trello de mentira também recusa tudo quando o teste pede (o desfazer recusado)
  const trelloFalso = { recusar: false };
  // #211: os cards que o Pedido avulso criou no Trello de mentira
  const cardsCriados = [];
  // #160: o checklist das artes de cada card (lido só pelo card aberto, no card que muda), com os itens da produção da arte
  const checklists = new Map();
  let nItem = 0;
  const itensDe = (id) => {
    if (!checklists.has(id)) checklists.set(id, String(ARTE.find((l) => l.fields.card_ID === id)?.fields.artes ?? '').split('|').map((a) => a.trim()).filter(Boolean).map((name) => ({ id: `item${++nItem}`, name, state: 'incomplete' })));
    return checklists.get(id);
  };
  const buscar = async (u, init = {}) => {
    const metodo = init.method ?? 'GET';
    // (a leitura do quadro, as listas, os campos e as etiquetas, #237, é a da Configuração, não a de um card: não conta)
    if (!(metodo === 'GET' && /^\/1\/boards\/quadroE2e(\/(lists|customFields|labels))?$/.test(new URL(u).pathname))) chamadasAoTrello.push(metodo === 'GET' ? `GET ${u}` : escrito(u, metodo));
    const caminho = new URL(u).pathname;
    // #247: o espelho da prioridade no campo Prioridade do card, com o corpo
    if (/^\/1\/cards\/[^/]+\/customField\/[^/]+\/item$/.test(caminho)) naPrioridade.push({ metodo, caminho: caminho.replace(/^\/1/, ''), corpo: init.body ? JSON.parse(String(init.body)) : null });
    const doCheck = /^\/1\/cards\/([^/]+)\/checklists$/.exec(caminho);
    if (doCheck && metodo === 'GET') return Response.json([{ id: `lista-${doCheck[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCheck[1]) }]);
    // #297: abrir o card lê o card com o checklist numa leitura só (e vê se ele ainda está no Trello)
    const doCardSo = /^\/1\/cards\/([0-9a-f]{24})$/.exec(caminho);
    if (doCardSo && metodo === 'GET') return Response.json({ id: doCardSo[1], closed: false, checklists: [{ id: `lista-${doCardSo[1]}`, name: 'ARTES PRODUZIDAS', checkItems: itensDe(doCardSo[1]) }], attachments: ANEXOS_NO_TRELLO.get(doCardSo[1]) ?? [] });
    // #283: o card pelo shortLink do anexo (o id dele)
    const doShortLink = /^\/1\/cards\/([A-Za-z0-9]{8})$/.exec(caminho);
    if (doShortLink && metodo === 'GET' && SHORT_LINKS.has(doShortLink[1])) return Response.json({ id: SHORT_LINKS.get(doShortLink[1]) });
    const doItem = /^\/1\/checklists\/lista-([^/]+)\/checkItems(?:\/([^/]+))?$/.exec(caminho);
    if (doItem) {
      const itens = itensDe(doItem[1]);
      if (metodo === 'DELETE') itens.splice(itens.findIndex((i) => i.id === doItem[2]), 1);
      if (metodo !== 'POST') return Response.json({});
      const item = { id: `item${++nItem}`, name: new URL(u).searchParams.get('name'), state: 'incomplete' };
      itens.push(item);
      return Response.json(item);
    }
    // #348: os cards das listas (id e pos), para o card ir em 2º: a saída do SP com três; #362: a entrada do G5 com três
    // (a ida à entrada e a volta à saída também vão em 2º); as outras vazias
    const POSICOES = {
      saidaSP: [{ id: 'cardDaSaida3', pos: 49152 }, { id: 'cardDaSaida1', pos: 16384 }, { id: 'cardDaSaida2', pos: 32768 }],
      entradaG5: [{ id: 'cardDaEntrada3', pos: 12288 }, { id: 'cardDaEntrada1', pos: 4096 }, { id: 'cardDaEntrada2', pos: 8192 }],
    };
    const daLista = /^\/1\/lists\/([^/]+)\/cards$/.exec(caminho);
    if (daLista && metodo === 'GET') return Response.json(POSICOES[daLista[1]] ?? []);
    // #237: as etiquetas do quadro (as que já existem; o PROMeiro não cria nenhuma), lidas para as escolhas da arte
    if (metodo === 'GET' && caminho === '/1/boards/quadroE2e/labels') return Response.json([{ id: 'lbIgnorar', name: 'IGNORAR', color: 'black' }, { id: 'lbMaterial', name: 'AGUARDANDO MATERIAL', color: 'yellow' }, { id: 'lbAprovacao', name: 'EM APROVAÇÃO', color: 'purple' }, { id: 'lbCaiu', name: 'CAIU', color: 'red' }]);
    if (metodo === 'GET' && /^\/1\/boards\/quadroE2e(\/(lists|customFields))?$/.test(caminho)) return Response.json(caminho.endsWith('quadroE2e') ? { name: 'Quadro fictício' } : []);
    // #211: o card novo do Pedido avulso (o caminho do envio): o card e o checklist das artes
    if (metodo === 'POST' && caminho === '/1/cards') {
      const corpo = init.body ? JSON.parse(String(init.body)) : {};
      const id = `cafe${String(++nItem).padStart(20, '0')}`;
      cardsCriados.push({ id, nome: corpo.name, lista: corpo.idList, due: corpo.due ?? null });
      return Response.json({ id, shortUrl: `https://trello.com/c/${id}` });
    }
    if (metodo === 'POST' && caminho === '/1/checklists') return Response.json({ id: `lista-${new URL(u).searchParams.get('idCard')}` });
    // #255: o item do checklist marcado, desmarcado ou renomeado muda de verdade (a leitura seguinte vê)
    const noItem = /^\/1\/cards\/([^/]+)\/checkItem\/([^/]+)$/.exec(caminho);
    if (noItem && metodo === 'PUT' && !trelloFalso.recusar && !caminho.includes(card(1))) {
      const i = itensDe(noItem[1]).find((x) => x.id === noItem[2]);
      const q = new URL(u).searchParams;
      if (i && q.get('state')) i.state = q.get('state');
      if (i && q.get('name')) i.name = q.get('name');
      return Response.json({});
    }
    if (metodo === 'GET' || !caminho.startsWith('/1/cards/')) throw new Error(`o teste não sai para a rede: ${u}`);
    if (trelloFalso.recusar) return new Response('recusado pelo Trello falso', { status: 400 });
    // #235: o anexo espelhado nos anexos do card devolve o id dele lá
    if (metodo === 'POST' && /^\/1\/cards\/[^/]+\/attachments$/.test(caminho)) return Response.json({ id: `anexo-e2e-${++nItem}` });
    if (new URL(u).pathname.includes(card(1))) return new Response('card recusado pelo Trello falso', { status: 400 });
    return Response.json({});
  };
  const trello = { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }), TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', TRELLO_CAMPO_PRIORIDADE: 'campoPrioE2e', TRELLO_PRIORIDADE_ALTA: 'opcaoAltaE2e' }, consultar: teable.consultar, buscar };
  const listas = { TRELLO_LISTA_SP: 'entradaSP', TRELLO_SAIDA_SP: 'saidaSP', TRELLO_LISTA_G5: 'entradaG5', TRELLO_SAIDA_G5: 'saidaG5' };
  // os trabalhos de tempo em tempo do servidor (a releitura do Teable, a cada minuto de relógio) não rodam sozinhos: os
  // passos arrumam as Produções direto no SQLite, e uma releitura que caísse no meio de um passo trazia de volta o que
  // estava no Teable falso, mais vezes quanto mais lenta a máquina (#183). A releitura tem os testes dela no Vitest; a
  // "releitura a cada minuto" conferida aqui é a da tela, pelo relógio do navegador
  // o aviso do Trello desligado de propósito (#375: ligado por padrão): os passos conferem que o servidor não pede nada
  // ao Trello, e as Produções vêm do Teable falso
  const s = await subir({ agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: (env, o) => criarCadastros(env, { ...o, buscar: teable }), env: { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas, TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...CADASTRO_DAS_ATRACOES } });
  await s.app.pessoasProntas;
  // o Roteiro (fictício) enviado para o card da Festa diz a atração
  const em = new Date().toISOString();
  // #260: as artes do texto contadas como o servidor conta ao gravar (o "N no texto" do card); direto no SQLite, sem a
  // conta, o roteiro ficava com 0 (o padrão da coluna) e o card dizia "0 no texto" com a AMANHÃ marcada no texto
  const { contarArtes } = await import(join(RAIZ, 'servidor', 'artes.mjs'));
  const metaDaFesta = { claquete: `Festa na Praça ${dm(3)} SP`, programa: 'Festa na Praça', redator: 'Rita Sousa', editor: 'Edu Lopes', selo: 'A12', duracaoAlvoSeg: 30, duracaoModo: 'max' };
  s.db.prepare('INSERT INTO roteiros (id, dono_email, dono_nome, meta, doc, n_artes, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run('roteiro-festa-e2e', CHEFE, 'Chefe', JSON.stringify(metaDaFesta), JSON.stringify(DOC_DA_FESTA), contarArtes(metaDaFesta, DOC_DA_FESTA), em, em);
  // #121: as artes do Roteiro da Festa dizem "AMANHÃ" (as versões lidas, como o servidor guarda ao gravar). O doc tem
  // a arte: a versão guardada é a que o servidor tira dele, e abrir o roteiro (que grava de novo) não a muda (#252)
  s.db.prepare('UPDATE roteiros SET versoes_lidas = ? WHERE id = ?').run(JSON.stringify([{ codigo: 'A', rotulo: 'amanhã', conhecida: true }]), 'roteiro-festa-e2e');
  s.db.prepare("INSERT INTO envios (roteiro_id, estado, card_id, em) VALUES (?, 'ok', ?, ?)").run('roteiro-festa-e2e', card(2), em);
  // o envio foi arrumado no banco depois da carga da subida: começar do zero (#375: o recarregar só roda com o
  // PROMeiro vazio), para a carga ligar a Produção ao Roteiro pelo envio
  await s.app.releituraPronta;
  s.db.prepare('DELETE FROM producoes').run();
  const carga = await fetch(`${s.api}/producoes/recarregar`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': CHEFE } });
  assert.equal(carga.status, 200, 'a carga das Produções');
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
  await fetch(`${s.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': CHEFE } });
  const navegador = await chromium.launch();
  let falhou = false;
  try {
    // SO=card-aberto roda só o card aberto (#160) e o vídeo dele
    if (process.env.SO === 'acabamento') {
      await produzindoComEspaco(navegador, s.url, s.db, s.api);
      await filmarOAcabamento(navegador, s.url, s.api);
    }
    // SO=topo roda só o topo (#168): a fila e as Produções no computador, a troca entre as telas e o vídeo dela
    else if (process.env.SO === 'topo') {
      await noComputador(navegador, s.url, 'light', chamadasAoTrello);
      await entradaNoCelular(navegador, s.url);
      await topoEntreAsTelas(navegador, s.url);
    }
    // SO=campanhas roda só as campanhas (#178)
    // SO=tablet roda só o tablet
    else if (process.env.SO === 'tablet') await noTablet(navegador, s.url);
    // SO=recolher roda o recolher e o abrir a Produção (#113), depois dos botões e do arrastar: a Produção aberta é a
    // Novela que eles deixam de volta na Entrada, com o que a Lia fez na linha do tempo (#307)
    else if (process.env.SO === 'recolher') {
      await osBotoes(navegador, s.url, chamadasAoTrello);
      await arrastarEDesfazer(navegador, s.url, chamadasAoTrello, trelloFalso);
      await recolherEAbrir(navegador, s.url, chamadasAoTrello, s.db);
    }
    // SO=botoes roda só os botões da etapa e o arrastar (o Entregar e o card em 2º na saída do Trello, #348)
    else if (process.env.SO === 'botoes') {
      await osBotoes(navegador, s.url, chamadasAoTrello);
      await arrastarEDesfazer(navegador, s.url, chamadasAoTrello, trelloFalso);
    }
    else if (process.env.SO === 'campanhas') await asCampanhas(navegador, s.url, chamadasAoTrello, s.db);
    // SO=filtro roda só o filtro por campanha (#179) e o vídeo dele
    else if (process.env.SO === 'filtro') await oFiltroDaCampanha(navegador, s.url, chamadasAoTrello, s.db, s.api);
    // SO=universal roda só o card aberto universal (#233)
    else if (process.env.SO === 'universal') {
      await oCardUniversal(navegador, s.url, s.db, s.api, trelloFalso, chamadasAoTrello);
      await osCaminhosEditaveis(navegador, s.url, s.db);
      await aConversa(navegador, s.url, s.db, s.api, chamadasAoTrello);
      await oLigarDaAtracao(navegador, s.url, s.db, s.api);
    }
    // SO=ligar roda só o ligar uma atração do card (#351)
    else if (process.env.SO === 'ligar') await oLigarDaAtracao(navegador, s.url, s.db, s.api);
    // SO=caminhos roda só os caminhos do card editáveis (#249)
    else if (process.env.SO === 'caminhos') await osCaminhosEditaveis(navegador, s.url, s.db);
    // SO=conversa roda só a conversa do card (#246)
    else if (process.env.SO === 'conversa') await aConversa(navegador, s.url, s.db, s.api, chamadasAoTrello);
    // SO=tempo roda só a linha do tempo do card aberto (#295), com as capturas em FOTOS_295 (com ANTES=1, só elas)
    else if (process.env.SO === 'tempo') await aLinhaDoTempo(navegador, s.url, s.db);
    // SO=revisao roda só a revisão informativa (#240)
    else if (process.env.SO === 'revisao') await aRevisaoInformativa(navegador, s.url, s.db, s.api, chamadasAoTrello, itensDe);
    // SO=prioridade roda só a prioridade à mão (#247): o menu do clique direito (e do segurar) nas Produções, no card
    // aberto, na Fila e na revisão
    else if (process.env.SO === 'prioridade') await aPrioridadeAMao(navegador, s.url, s.db, naPrioridade);
    else if (process.env.SO === 'prazo') await oPrazo(navegador, s.url, chamadasAoTrello, s.db);
    // SO=prazo-sugerido roda só o prazo sugerido (#293), com as capturas em CAPTURAS_293
    else if (process.env.SO === 'prazo-sugerido') await oPrazoSugerido(navegador, s.url, chamadasAoTrello, s.db);
    // SO=filmes-e-vts roda só os blocos dos filmes e dos VTs e os filtros "sem designer" e "meus cards" (#217)
    else if (process.env.SO === 'filmes-e-vts') await filmesEVtsEFiltros(navegador, s.url, s.db, s.api);
    // SO=prioridades roda só o filtro das prioridades (#285)
    else if (process.env.SO === 'prioridades') await oFiltroDasPrioridades(navegador, s.url, s.db, s.api);
    // SO=pilha roda só a pilha das recolhidas e as divisórias recolhíveis (#284), com as capturas em CAPTURAS_284
    // SO=aviso roda só o aviso dos filtros que escondem tudo (#317), com as capturas em CAPTURAS_317
    else if (process.env.SO === 'aviso') await oAvisoDosFiltros(navegador, s.url, s.db, s.api);
    else if (process.env.SO === 'pilha') await aPilhaEAsDivisorias(navegador, s.url, s.db, s.api);
    // SO=arrumar roda só o arrumar as praças (#159)
    else if (process.env.SO === 'arrumar') await arrumarAsPracas(navegador, s.url);
    // SO=visoes roda só as visões por designer e por atração (#223)
    else if (process.env.SO === 'visoes') await asVisoes(navegador, s.url, s.db, s.api);
    // SO=pedido roda só o Pedido avulso na Entrada (#211)
    // SO=claquete roda só o cadastrar no ligar da claquete (#281)
    else if (process.env.SO === 'claquete') await oCadastrarNaClaquete(navegador, s.url, s.db, s.api);
    // SO=atracao roda só a lista de atrações por cima e o cadastrar do card (#281)
    else if (process.env.SO === 'atracao') await aAtracaoPorCima(navegador, s.url, s.db, s.api);
    // SO=balao-campanha roda só o balão das campanhas do card aberto (#350), com as capturas em CAPTURAS_350
    // SO=producoes350 roda só a cabeça do Kanban, a Lista, o nome longo e os Filmes e os VTs por designer (#350)
    else if (process.env.SO === 'producoes350') await asProducoesDo350(navegador, s.url, s.db, s.api);
    // SO=busca roda só o espaço e a busca (#161; #350: na visualização escolhida)
    else if (process.env.SO === 'busca') await espacoEBusca(navegador, s.url, s.db, s.api, chamadasAoTrello);
    else if (process.env.SO === 'balao-campanha') await oBalaoDaCampanha(navegador, s.url, s.db, s.api);
    // SO=fotos282 tira as capturas do #282 (com ANTES=1, as do código de antes), em FOTOS_282
    else if (process.env.SO === 'fotos282') await asFotosDo282(navegador, s.url, s.db, s.app);
    // SO=fotos283 tira as capturas do #283 (com ANTES=1, as do código de antes), em FOTOS_283
    else if (process.env.SO === 'fotos283') await asFotosDo283(navegador, s.url, s.db, s.api, chamadasAoTrello, s.app);
    // SO=fotos289 tira as capturas do #289 (com ANTES=1, as do código de antes), em FOTOS_289
    else if (process.env.SO === 'fotos289') await asFotosDo289(navegador, s.url, s.db);
    // SO=fotos294 tira as capturas do #294 (com ANTES=1, as do código de antes), em FOTOS_294
    else if (process.env.SO === 'fotos294') await asFotosDo294(navegador, s.url, s.db);
    // SO=rascunho roda só o rascunho do Pedido avulso que não se perde (#289)
    else if (process.env.SO === 'rascunho') await oRascunhoDoPedido(navegador, s.url, s.db);
    // SO=fotos296 tira as capturas do #296 (com ANTES=1, as do código de antes), em FOTOS_296, e varre as telas
    else if (process.env.SO === 'fotos296') await asFotosDo296(navegador, s.url, s.db);
    else if (process.env.SO === 'pedido') await oPedidoAvulso(navegador, s.url, s.db, chamadasAoTrello, cardsCriados, itensDe);
    // SO=fotos tira o jogo único das capturas do card aberto (#260), nas pastas de FOTOS (ou de CAPTURAS)
    else if (process.env.SO === 'fotos') await oJogoDeFotos(navegador, s.url, s.db, s.api, itensDe);
    // SO=colunas412 roda só as praças todas abertas e as colunas grandes e compactas (#412), com as capturas em
    // CAPTURAS_412 (com ANTES=1, só as capturas, no código de antes)
    else if (process.env.SO === 'colunas412') await asColunasDo412(navegador, s.url, s.db, s.api);
    // SO=tamanhos440 roda só os três tamanhos de card e o título curto numa linha (#440), com as capturas em
    // CAPTURAS_440 (com ANTES=1, só as capturas, no código de antes)
    else if (process.env.SO === 'tamanhos440') await osTamanhosDo440(navegador, s.url, s.db, s.api);
    // SO=largura450 roda só a largura da coluna seguindo o tamanho dos cards (#450), com as capturas em CAPTURAS_450
    // (com ANTES=1, só as capturas, no código de antes)
    else if (process.env.SO === 'largura450') await aLarguraDoTamanhoDo450(navegador, s.url, s.db, s.api);
    // SO=troca452 mede a troca de tamanho das colunas quadro a quadro (#452), com as capturas em CAPTURAS_452
    else if (process.env.SO === 'troca452') await aTrocaDeTamanhoDo452(navegador, s.url, s.db, s.api);
    // SO=largura454 mede as larguras das colunas e das praças (#454), com as capturas em CAPTURAS_454
    else if (process.env.SO === 'largura454') await aLarguraFixaDoTamanhoDo454(navegador, s.url, s.db, s.api);
    // SO=c3 roda só as Produções na C3 (#402), com as capturas em CAPTURAS_402
    else if (process.env.SO === 'c3') await aC3(navegador, s.url, s.db, s.api, chamadasAoTrello);
    else if (process.env.SO === 'card-aberto') {
      await oCardAberto(navegador, s.url, chamadasAoTrello, s.db);
      await filmarOCardAberto(navegador, s.url, s.db);
    } else await tudo();
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);

  async function tudo() {
    // DESDE=passo pula os passos de antes dele (para repetir a partir de uma falha; a rodada inteira é sem ele)
    let chegou = !process.env.DESDE;
    const vale = (passo) => (chegou ||= passo === process.env.DESDE);
    for (const tema of ['light', 'dark']) if (vale('noComputador')) await noComputador(navegador, s.url, tema, chamadasAoTrello);
    if (vale('noTablet')) await noTablet(navegador, s.url);
    if (vale('oQueCabeEAGrade')) await oQueCabeEAGrade(navegador, s.url, s.api);
    for (const tema of ['light', 'dark']) if (vale('noCelular')) await noCelular(navegador, s.url, tema, chamadasAoTrello);
    if (vale('entradaNoCelular')) await entradaNoCelular(navegador, s.url);
    if (vale('osBotoes')) await osBotoes(navegador, s.url, chamadasAoTrello);
    if (vale('arrastarEDesfazer')) await arrastarEDesfazer(navegador, s.url, chamadasAoTrello, trelloFalso);
    if (vale('recolherEAbrir')) await recolherEAbrir(navegador, s.url, chamadasAoTrello, s.db);
    if (vale('artesFeitas')) await artesFeitas(navegador, s.url, s.db);
    if (vale('oCodigoDesligado')) await oCodigoDesligado(navegador, s.url, s.api);
    if (vale('asVersoesAMaoSemRoteiro')) await asVersoesAMaoSemRoteiro(navegador, s.url);
    if (vale('topoEntreAsTelas')) await topoEntreAsTelas(navegador, s.url);
    if (vale('arrumarAsPracas')) await arrumarAsPracas(navegador, s.url);
    if (vale('divisoriasPorDia')) await divisoriasPorDia(navegador, s.url, s.db);
    if (vale('espacoEBusca')) await espacoEBusca(navegador, s.url, s.db, s.api, chamadasAoTrello);
    if (vale('produzindoComEspaco')) await produzindoComEspaco(navegador, s.url, s.db, s.api);
    if (vale('filmarOAcabamento')) await filmarOAcabamento(navegador, s.url, s.api);
    if (vale('oPrazo')) await oPrazo(navegador, s.url, chamadasAoTrello, s.db);
    if (vale('oPrazoSugerido')) await oPrazoSugerido(navegador, s.url, chamadasAoTrello, s.db);
    if (vale('oCardAberto')) await oCardAberto(navegador, s.url, chamadasAoTrello, s.db);
    if (vale('filmarOCardAberto')) await filmarOCardAberto(navegador, s.url, s.db);
    if (vale('asCampanhas')) await asCampanhas(navegador, s.url, chamadasAoTrello, s.db);
    if (vale('oFiltroDaCampanha')) await oFiltroDaCampanha(navegador, s.url, chamadasAoTrello, s.db, s.api);
    if (vale('oCardUniversal')) await oCardUniversal(navegador, s.url, s.db, s.api, trelloFalso, chamadasAoTrello);
    if (vale('osCaminhosEditaveis')) await osCaminhosEditaveis(navegador, s.url, s.db);
    if (vale('aConversa')) await aConversa(navegador, s.url, s.db, s.api, chamadasAoTrello);
    if (vale('aRevisaoInformativa')) await aRevisaoInformativa(navegador, s.url, s.db, s.api, chamadasAoTrello);
    if (vale('aPrioridadeAMao')) await aPrioridadeAMao(navegador, s.url, s.db, naPrioridade);
    if (vale('filmesEVtsEFiltros')) await filmesEVtsEFiltros(navegador, s.url, s.db, s.api);
    if (vale('oFiltroDasPrioridades')) await oFiltroDasPrioridades(navegador, s.url, s.db, s.api);
    if (vale('asVisoes')) await asVisoes(navegador, s.url, s.db, s.api);
    if (vale('oPedidoAvulso')) await oPedidoAvulso(navegador, s.url, s.db, chamadasAoTrello, cardsCriados, itensDe);
    if (vale('aAtracaoPorCima')) await aAtracaoPorCima(navegador, s.url, s.db, s.api);
    if (vale('oCadastrarNaClaquete')) await oCadastrarNaClaquete(navegador, s.url, s.db, s.api);
    if (vale('oBalaoDaCampanha')) await oBalaoDaCampanha(navegador, s.url, s.db, s.api);
    if (vale('oLigarDaAtracao')) await oLigarDaAtracao(navegador, s.url, s.db, s.api);
    if (vale('filmar')) await filmar(navegador, s.url, s.db, s.api);
    // #289, por último: as artes e as alterações que ele inclui no card da Festa ficam
    if (vale('oRascunhoDoPedido')) await oRascunhoDoPedido(navegador, s.url, s.db);
    // #284: a pilha das recolhidas e as divisórias recolhíveis
    if (vale('aPilhaEAsDivisorias')) await aPilhaEAsDivisorias(navegador, s.url, s.db, s.api);
    // #283: o pôster do filme no card aberto, no resumido e na lista (os cards dele ficam de fora dos passos de antes)
    if (vale('asFotosDo283')) await asFotosDo283(navegador, s.url, s.db, s.api, chamadasAoTrello, s.app);
    // #295: a linha do tempo do card aberto com 15 eventos (troca os eventos da Festa)
    if (vale('aLinhaDoTempo')) await aLinhaDoTempo(navegador, s.url, s.db);
    // #317: o aviso dos filtros que escondem tudo e a pílula ligada bem marcada
    if (vale('oAvisoDosFiltros')) await oAvisoDosFiltros(navegador, s.url, s.db, s.api);
    // #412: as praças todas abertas e as colunas grandes e compactas
    if (vale('asColunasDo412')) await asColunasDo412(navegador, s.url, s.db, s.api);
    // #440: os três tamanhos de card e o título curto numa linha
    if (vale('osTamanhosDo440')) await osTamanhosDo440(navegador, s.url, s.db, s.api);
    // #452: a troca de tamanho desliza numa só transição (o card à vista não se mexe, as larguras e o mínimo deslizam)
    if (vale('aTrocaDeTamanhoDo452')) await aTrocaDeTamanhoDo452(navegador, s.url, s.db, s.api);
    // #454: as larguras fixas por tamanho; a praça é a soma das colunas, sem esticar; as outras praças não mudam
    if (vale('aLarguraFixaDoTamanhoDo454')) await aLarguraFixaDoTamanhoDo454(navegador, s.url, s.db, s.api);
    // #350: por último (troca os designers da Festa e do filme)
    if (vale('asProducoesDo350')) await asProducoesDo350(navegador, s.url, s.db, s.api);
    // #402: a C3 (arruma o palco e o devolve como estava)
    if (vale('aC3')) await aC3(navegador, s.url, s.db, s.api, chamadasAoTrello);
  }
}

/**
 * #317: o filtro que esconde tudo não parece mais uma tela quebrada. A pílula ligada (a `PilulaDeFiltro`) se distingue
 * de longe da desligada; com os filtros ligados escondendo todas as Produções, no lugar das praças abertas (ao lado da
 * pilha das recolhidas, que continuam com as contagens em zero) fica a linha curta com o que está escondendo ("nenhum
 * card seu", "nenhuma prioridade") e o "desligar o filtro", que mostra tudo de novo na hora; com mais de um, um toque
 * desliga todos. Com o filtro que esconde só parte, nada muda. No Kanban e na Lista, no computador e no celular, claro e
 * escuro (a Agenda da fila fica no agenda-celular.e2e.cjs). Com CAPTURAS_317=pasta, as capturas (com ANTES=1, as do código de antes, sem conferir).
 */
async function oAvisoDosFiltros(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_317 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const prefixo = ANTES ? 'antes' : 'depois';
  const foto = async (p, nome, alvo) => {
    if (!PASTA) return;
    await quieta(p);
    await p.waitForTimeout(250);
    await (alvo ?? p).screenshot({ path: join(PASTA, `${prefixo}-${nome}.png`) });
  };
  // o palco: as Produções do começo; nenhuma da Lia, nenhuma de prioridade; a Festa sem designer (o filtro parcial)
  const DO_COMECO = ['Show da Noite', 'Festa na Praça', 'Cozinha de Vó', 'Novela Sinfonia', 'Jogo Final', 'Filme da Tarde'];
  const guardadas = db.prepare('SELECT id, claquete, designers, prioridade, prioridade_a_mao, arquivada FROM producoes').all();
  const arquivar = db.prepare('UPDATE producoes SET arquivada = ? WHERE id = ?');
  for (const l of guardadas) arquivar.run(DO_COMECO.some((c) => l.claquete.startsWith(c)) ? 0 : 1, l.id);
  db.prepare('UPDATE producoes SET prioridade = NULL, prioridade_a_mao = NULL').run();
  db.prepare("UPDATE producoes SET designers = ? WHERE claquete NOT LIKE 'Festa na Praça%'").run(JSON.stringify(['Dora Lima']));
  db.prepare("UPDATE producoes SET designers = '[]', etapa = 'entrada' WHERE claquete LIKE 'Festa na Praça%'").run();
  db.prepare("UPDATE producoes SET entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(ha(1));
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  const pilula = (p, nome) => p.locator('.prod-filtros .cfg-filtro', { hasText: nome });
  const aviso = (p) => p.locator('.nada-no-filtro');
  const cardsAVista = (p) => p.locator('.prod-card').count();
  // PARTES_317=producoes,pilulas escolhe as partes (para repetir só uma)
  const parte = (k) => (process.env.PARTES_317 || 'producoes,pilulas').split(',').includes(k);
  try {
    // ---------- no computador e no celular, claro e escuro: o Kanban e a Lista ----------
    if (parte('producoes')) for (const [onde, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 1000 } }], ['celular', devices['iPhone 13']]])
      for (const tema of ['light', 'dark']) {
        const nome = `${onde}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        assert.equal((await preferir(limpo)).status, 200);
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 });
        await cardDe(p, 'Festa na Praça').waitFor();
        await quieta(p);
        const todos = await cardsAVista(p);
        assert.ok(todos > 2, `${nome}: abre com todos (${todos})`);
        await foto(p, `designer-${nome}-sem-filtro`);
        // o filtro parcial ("sem designer": só a Festa): nada muda, nenhum aviso
        await pilula(p, 'sem designer').click();
        await quieta(p);
        await p.waitForTimeout(500);
        if (!ANTES) {
          assert.equal(await cardsAVista(p), 1, `${nome}: "sem designer" deixa só a Festa`);
          assert.equal(await aviso(p).count(), 0, `${nome}: com o filtro parcial, nenhum aviso`);
        }
        await foto(p, `designer-${nome}-filtro-parcial`);
        await foto(p, `designer-${nome}-pilulas`, p.locator('.prod-cabeca'));
        await pilula(p, 'sem designer').click();
        await quieta(p);
        // "meus cards" sem nenhum card da Lia: o aviso, no lugar das praças abertas
        await pilula(p, 'meus cards').click();
        await quieta(p);
        await p.waitForTimeout(500);
        await foto(p, `designer-${nome}-meus-cards`);
        if (!ANTES) {
          await aviso(p).waitFor();
          assert.equal(await cardsAVista(p), 0);
          assert.match(await aviso(p).innerText(), /^nenhum card seu\s*·?\s*desligar o filtro$/, `${nome}: o aviso diz o filtro e o desligar`);
          // as praças continuam: todas na pilha das recolhidas (vazias), com as contagens em zero; o aviso ao lado, no
          // lugar das abertas (no celular, antes da pilha, logo embaixo das pílulas)
          const forma = await p.evaluate(() => {
            const a = document.querySelector('.nada-no-filtro').getBoundingClientRect();
            const pi = document.querySelector('.prod-pilha')?.getBoundingClientRect();
            return { pilha: !!pi, aoLado: pi ? a.left >= pi.right - 1 : false, antes: pi ? a.bottom <= pi.top + 1 : false, abertas: document.querySelectorAll('.prod-blocos > .prod-bloco').length, dentro: a.right <= innerWidth + 1 };
          });
          assert.ok(forma.pilha && forma.abertas === 0 && forma.dentro && (onde === 'computador' ? forma.aoLado : forma.antes), `${nome}: a pilha das recolhidas e o aviso no lugar das abertas (${JSON.stringify(forma)})`);
          await semRolagemDeLado(p, `${nome}, com o aviso`);
          assert.deepEqual(await checksVerdes(p), [], `${nome}: nada de check verde`);
          // o desligar: tudo de novo, na hora, e o filtro desligado
          await aviso(p).getByRole('button', { name: 'desligar o filtro' }).click();
          await aviso(p).waitFor({ state: 'detached' });
          assert.equal(await pilula(p, 'meus cards').getAttribute('aria-pressed'), 'false');
          await cardDe(p, 'Festa na Praça').waitFor();
          assert.equal(await cardsAVista(p), todos, `${nome}: desligar mostra tudo de novo`);
          // "prioridades" sem nenhuma prioridade: liga e mostra o aviso
          await pilula(p, 'prioridades').click();
          await aviso(p).waitFor();
          assert.equal(await pilula(p, 'prioridades').getAttribute('aria-pressed'), 'true', `${nome}: o filtro das prioridades fica ligado, com o aviso`);
          assert.match(await aviso(p).innerText(), /^nenhuma prioridade\s*·?\s*desligar o filtro$/);
          await foto(p, `designer-${nome}-prioridades`);
          // com dois ligados, um toque desliga os dois
          await pilula(p, 'meus cards').click();
          await quieta(p);
          assert.match(await aviso(p).innerText(), /desligar os filtros$/, `${nome}: com dois ligados, "desligar os filtros"`);
          await foto(p, `designer-${nome}-dois-filtros`);
          await aviso(p).getByRole('button', { name: 'desligar os filtros' }).click();
          await aviso(p).waitFor({ state: 'detached' });
          assert.deepEqual(await p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-pressed'))), ['false', 'false', 'false'], `${nome}: um toque desliga todos`);
          await cardDe(p, 'Festa na Praça').waitFor();
          // na Lista, o mesmo aviso no lugar dos grupos
          await p.locator('.prod-visualizacao [data-visualizacao="lista"]').click();
          await quieta(p);
          await pilula(p, 'meus cards').click();
          await aviso(p).waitFor();
          assert.equal(await cardsAVista(p), 0);
          await semRolagemDeLado(p, `${nome}, a Lista com o aviso`);
          await foto(p, `designer-${nome}-lista-meus-cards`);
          await aviso(p).getByRole('button', { name: 'desligar o filtro' }).click();
          await aviso(p).waitFor({ state: 'detached' });
          await cardDe(p, 'Festa na Praça').waitFor();
          await p.locator('.prod-visualizacao [data-visualizacao="kanban"]').click();
        } else {
          await pilula(p, 'meus cards').click();
          await quieta(p);
          await p.locator('.prod-visualizacao [data-visualizacao="lista"]').click();
          await quieta(p);
          await pilula(p, 'meus cards').click();
          await quieta(p);
          await p.waitForTimeout(500);
          await foto(p, `designer-${nome}-lista-meus-cards`);
          await pilula(p, 'meus cards').click();
          await p.locator('.prod-visualizacao [data-visualizacao="kanban"]').click();
        }
        assert.deepEqual(erros, []);
        await ctx.close();
      }
    // ---------- a pílula ligada × desligada nos 5 estilos, claro e escuro ----------
    if (parte('pilulas')) for (const estilo of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
      for (const tema of ['light', 'dark']) {
        assert.equal((await preferir({ ...limpo, 'tema.estilo': estilo, 'producoes.filtros': { semDesigner: true, meus: false } })).status, 200);
        const { ctx, p } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 700 }, colorScheme: tema, deviceScaleFactor: 2 });
        await cardDe(p, 'Festa na Praça').waitFor();
        await foto(p, `pilulas-${estilo}-${tema === 'dark' ? 'escuro' : 'claro'}`, p.locator('.prod-filtros'));
        if (!ANTES) {
          // ligada × desligada, de longe: o fundo e o texto da ligada contrastam com os da desligada
          const [ligada, desligada] = await p.locator('.prod-filtros .cfg-filtro').evaluateAll((bs) => bs.slice(0, 2).map((b) => { const c = getComputedStyle(b); return { fundo: c.backgroundColor, texto: c.color, prensada: b.getAttribute('aria-pressed') }; }));
          assert.ok(ligada.prensada === 'true' && desligada.prensada === 'false' && ligada.fundo !== desligada.fundo && ligada.texto !== desligada.texto, `${estilo} ${tema}: a ligada se distingue (${JSON.stringify([ligada, desligada])})`);
        }
        await ctx.close();
      }
  } finally {
    const voltar = db.prepare('UPDATE producoes SET designers = ?, prioridade = ?, prioridade_a_mao = ?, arquivada = ? WHERE id = ?');
    for (const l of guardadas) voltar.run(l.designers, l.prioridade, l.prioridade_a_mao, l.arquivada, l.id);
    await preferir(limpo);
  }
  if (!ANTES) console.log('ok: #317, o aviso dos filtros que escondem tudo (com o desligar) e a pílula ligada bem marcada, no Kanban e na Lista, no computador e no celular');
}
/**
 * #284: as praças recolhidas empilhadas numa coluna só, à esquerda, na ordem das praças (os Filmes e os VTs no fim), sem
 * rolar de lado e sem vazar; a vazia (sem Produção) não abre; as alças da recolhida e da aberta na mesma altura; abrir
 * leva a praça, deslizando, para a primeira posição das abertas (as outras deslizam para a direita) e fechar a leva de
 * volta à pilha; a ordem fica lembrada por pessoa. As divisórias de data em todas as colunas (a Entrada pelo dia em que
 * entrou, a Produzindo pelo prazo ou pela exibição, o Entregue com 7 dias e os mais antigos recolhidos), recolhíveis com
 * as Vagas e lembradas por pessoa; a contagem curta ("2/2 artes"). As capturas (computador e celular, claro e escuro, a
 * designer e o editor, os 5 estilos e os quadros do abrir) vão para CAPTURAS_284.
 */
async function aPilhaEAsDivisorias(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_284 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.waitForTimeout(200), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  const amanha = new Date(agora + DIA).toISOString();
  // a Produção com as artes todas prontas (Produzindo, com prazo) e uma entregue há 6 dias no SP
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, artes_marcadas, card_id, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('f284-pronta', `Ponto Final ${dm(2)} SP`, 'SP', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['HOJE', 'AMANHÃ']), JSON.stringify(['HOJE', 'AMANHÃ']), null, ha(2), null, amanha, agoraIso, agoraIso);
  inserir.run('f284-antiga', `Bloco Antigo ${dm(-6)} SP`, 'SP', 'entregue', JSON.stringify(['Enzo Prado']), JSON.stringify(['HOJE']), JSON.stringify(['HOJE']), null, ha(9), ha(6), null, agoraIso, agoraIso);
  // o palco de sempre: só as Produções do começo (as que os passos de antes criaram ficam arquivadas até o fim deste), nas
  // etapas do começo
  const DO_COMECO = ['Show da Noite', 'Festa na Praça', 'Cozinha de Vó', 'Novela Sinfonia', 'Jogo Final', 'Jogo Antigo', 'Filme da Tarde', 'Ponto Final', 'Bloco Antigo'];
  const escondidas = db.prepare('SELECT id, claquete FROM producoes WHERE arquivada = 0').all().filter((l) => !DO_COMECO.some((c) => l.claquete.startsWith(c))).map((l) => l.id);
  const arquivar = db.prepare('UPDATE producoes SET arquivada = ? WHERE id = ?');
  for (const id of escondidas) arquivar.run(1, id);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ?, prazo_em = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']));
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(ha(1));
  // #419: os Filmes e os VTs abrem com as praças; aqui a pessoa já os recolheu (a pilha deste cenário conta com eles)
  const limpo = { 'producoes.recolhidos': ['FILMES', 'VTS'], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  const preferir = (prefs, email = LIA) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  for (const email of [LIA, EDU]) assert.equal((await preferir(limpo, email)).status, 200, 'as preferências limpas');
  const pilha = (p) => p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  const abertas = (p) => p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  try {
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await p.locator('.prod-bloco').first().waitFor();
    await quieta(p);
    // a pilha: as recolhidas numa coluna só, na ordem das praças, os Filmes e os VTs no fim; o RJ e o INTER (vazios) nela
    assert.deepEqual(await abertas(p), ['G5', 'SP'], 'a 1600 px, as duas que cabem abertas');
    assert.deepEqual(await pilha(p), ['RJ', 'INTER', 'FILMES', 'VTS'], 'a pilha na ordem das praças, os Filmes e os VTs no fim');
    const forma = await p.locator('.prod-blocos').evaluate((a) => {
      const pi = a.querySelector('.prod-pilha');
      const bs = [...pi.children].map((b) => b.getBoundingClientRect());
      const primeiraAberta = a.querySelector(':scope > .prod-bloco').getBoundingClientRect();
      return { umaColuna: new Set(bs.map((r) => Math.round(r.left))).size === 1, empilhadas: bs.every((r, i) => !i || r.top >= bs[i - 1].bottom), aEsquerda: bs[0].right <= primeiraAberta.left, vaza: pi.scrollWidth > pi.clientWidth, rolaDeLado: a.scrollWidth - a.clientWidth, larguraDaPilha: pi.getBoundingClientRect().width };
    });
    assert.ok(forma.umaColuna && forma.empilhadas && forma.aEsquerda && !forma.vaza && forma.rolaDeLado <= 1, `as recolhidas numa coluna à esquerda, sem rolar de lado nem vazar (${JSON.stringify(forma)})`);
    // #284 reaberto: na pilha, cada recolhida é a tira de sempre (a de antes do #284): a alça e a seta no topo, uma embaixo
    // da outra, o nome na vertical (16 px) e as contagens com as bolinhas embaixo, tudo à vista, também na vazia
    const tiras = await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) =>
      bs.map((b) => {
        const [alca, seta, sigla, contas] = ['.prod-alca', '.prod-mostrar', '.prod-sigla', '.prod-contas-recolhido'].map((q) => b.querySelector(q));
        const r = [alca, seta, sigla, contas].map((e) => e.getBoundingClientRect());
        const centro = (x) => x.left + x.width / 2;
        return {
          praca: b.dataset.praca,
          emOrdem: r.every((x, i) => !i || x.top >= r[i - 1].bottom - 7),
          // o nome na vertical, lido de baixo para cima (o giro do nome da coluna fina)
          vertical: getComputedStyle(sigla.parentElement).writingMode === 'vertical-rl' && /rotate|matrix\(-1/.test(getComputedStyle(sigla.parentElement).transform) && r[2].height > r[2].width,
          centradas: r.every((x) => Math.abs(centro(x) - centro(r[0])) <= 2),
          aVista: [alca, seta].every((e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity !== '0'),
          sigla: parseFloat(getComputedStyle(sigla).fontSize),
          bolinhas: contas.querySelectorAll('li > i').length,
          largura: Math.round(b.getBoundingClientRect().width),
        };
      }),
    );
    assert.ok(tiras.every((t) => t.emOrdem && t.vertical && t.centradas && t.aVista && t.sigla === 16 && t.bolinhas === 3 && t.largura === 64), `as recolhidas com o visual de sempre (${JSON.stringify(tiras)})`);
    // as alças da recolhida e da aberta na mesma altura (o meio de cada uma)
    const alcas = await p.locator('.prod-alca').evaluateAll((as) => as.map((a) => { const r = a.getBoundingClientRect(); return { praca: a.closest('.prod-bloco').dataset.praca, meio: r.top + r.height / 2, visivel: getComputedStyle(a).visibility }; }));
    const daPilha = alcas.find((a) => a.praca === 'RJ');
    const daAberta = alcas.find((a) => a.praca === 'G5');
    assert.ok(Math.abs(daPilha.meio - daAberta.meio) <= 1, `a alça da recolhida e a da aberta na mesma altura (${JSON.stringify(alcas)})`);
    // a vazia não abre: o clique e a seta não fazem nada
    await p.locator('.prod-bloco[data-praca="RJ"]').click();
    await p.waitForTimeout(300);
    assert.deepEqual(await abertas(p), ['G5', 'SP'], 'a praça vazia não abre');
    assert.ok(await p.locator('.prod-bloco[data-praca="RJ"] .prod-mostrar').isDisabled(), 'a seta da vazia não abre');
    assert.deepEqual(await contasRecolhido(p, 'RJ'), [0, 0, 0], 'a vazia com as contagens em zero');
    // a contagem curta das artes
    assert.equal(await artesDoCard(cardDe(p, 'Ponto Final')), '2/2 artes', 'a contagem curta: "2/2 artes"');
    // as colunas mais largas (#284): a coluna com card na largura de leitura nova
    // (#412: a compacta, a Entregue de início, tem a largura mínima dela, --coluna-compacta)
    const larguras = await p.locator('.prod-blocos > .prod-bloco .prod-coluna:not(.fina):not(.compacta)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width));
    const compactas = await p.locator('.prod-blocos > .prod-bloco .prod-coluna.compacta:not(.fina)').evaluateAll((cs) => cs.map((c) => c.getBoundingClientRect().width));
    assert.ok(compactas.every((w) => w >= 169), `as compactas na largura mínima delas (${compactas})`);
    // #402 (a C3): o bloco guarda o mínimo de 3 colunas de leitura (3 × 260 px), repartido 1 : 1,5 : 1; a Entrada e a
    // Entregue ficam com no mínimo 3/3,5 dele (~223 px), a Produzindo com 1,5 vez isso
    // #412: com a Entregue compacta, o mínimo é de 2 colunas de leitura repartidas 1 : 1,5 (a Entrada com ~207 px)
    assert.ok(larguras.every((w) => w >= (259 * 2) / 2.5), `as colunas com card na largura mínima (${larguras})`);
    assert.deepEqual(await passamDaBorda(p), [], 'nada passa da borda do card');
    await foto(p, 'computador-claro-pracas-recolhidas');

    // abrir uma recolhida: ela vai para a primeira posição das abertas, deslizando; as outras deslizam para a direita
    const quadros = () =>
      p.evaluate(
        () =>
          new Promise((ok) => {
            const q = [];
            const inicio = performance.now();
            const medir = () => {
              const x = (s) => document.querySelector(`.prod-bloco[data-praca="${s}"]`)?.getBoundingClientRect().left ?? null;
              q.push({ ms: Math.round(performance.now() - inicio), filmes: x('FILMES'), g5: x('G5') });
              if (performance.now() - inicio < 700) requestAnimationFrame(medir);
              else ok(q);
            };
            requestAnimationFrame(medir);
          }),
      );
    const deslizou = (q, k, onde) => {
      const xs = q.map((f) => f[k]).filter((x) => x !== null);
      const [de, para] = [xs[0], xs.at(-1)];
      const meio = xs.filter((x) => Math.abs(x - de) > 2 && Math.abs(x - para) > 2);
      assert.ok(Math.abs(para - de) > 20 && meio.length >= 2, `${onde}: desliza de ${de?.toFixed(0)} a ${para?.toFixed(0)} (${meio.length} quadros no meio)`);
      return { de, para };
    };
    const antesDeAbrir = await p.locator('.prod-bloco[data-praca="FILMES"]').evaluate((b) => b.getBoundingClientRect().left);
    const medindo = quadros();
    if (PASTA) {
      // os quadros da animação de abrir, devagar (a 1/8 da velocidade)
      const cdp = await ctx.newCDPSession(p);
      await cdp.send('Animation.enable');
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.125 });
      const lendo = medindo.catch(() => {});
      await lendo;
      await p.reload();
      await p.locator('.prod-bloco').first().waitFor();
      await p.waitForTimeout(600);
      const devagar = p.locator('.prod-bloco[data-praca="FILMES"]').click();
      await devagar;
      for (const [i, ms] of [0, 300, 700, 1200, 2200].entries()) {
        await p.waitForTimeout(i ? ms - [0, 300, 700, 1200, 2200][i - 1] : 30);
        await p.screenshot({ path: join(PASTA, `abrir-quadro-${i + 1}.png`) });
      }
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
      await p.waitForTimeout(600);
      // de volta ao começo, para a medida em tempo real
      await p.locator('.prod-bloco[data-praca="FILMES"] .prod-recolher').click();
      await quieta(p);
    }
    await gravarMovimento(p);
    const medida = quadros();
    await p.locator('.prod-bloco[data-praca="FILMES"]').click();
    const q = await medida;
    await quieta(p);
    assert.deepEqual(await abertas(p), ['FILMES', 'G5', 'SP'], 'a que abriu na primeira posição das abertas');
    assert.deepEqual(await pilha(p), ['RJ', 'INTER', 'VTS'], 'e saiu da pilha');
    const filmes = deslizou(q, 'filmes', 'a praça que abre');
    assert.ok(Math.abs(filmes.de - antesDeAbrir) < 4, `a praça sai de onde estava na pilha (${filmes.de} · ${antesDeAbrir})`);
    const g5 = deslizou(q, 'g5', 'a aberta vizinha');
    assert.ok(g5.para > g5.de, 'a vizinha desliza para a direita');
    const houve = await movimento(p);
    assert.ok(houve.includes('deslize bloco FILMES') && houve.includes('deslize bloco G5') && houve.includes('deslize bloco SP'), `as praças deslizam (${houve})`);
    await foto(p, 'computador-claro-pracas-abertas');
    // lembrada por pessoa: depois de recarregar, a ordem e a aberta ficam
    await p.reload();
    await p.locator('.prod-bloco').first().waitFor();
    await quieta(p);
    // (#412: todas as que ela deixou abertas, na ordem dela)
    assert.deepEqual(await abertas(p), ['FILMES', 'G5', 'SP'], 'a ordem e as abertas lembradas');
    // fechar: volta à pilha, no lugar dela, deslizando
    await gravarMovimento(p);
    const fechando = quadros();
    await p.locator('.prod-bloco[data-praca="FILMES"] .prod-recolher').click();
    const qf = await fechando;
    await quieta(p);
    assert.deepEqual(await pilha(p), ['RJ', 'INTER', 'FILMES', 'VTS'], 'fechada, volta ao lugar dela na pilha');
    await abrirAsPracas(p, ['SP']);
    await quieta(p);
    deslizou(qf, 'filmes', 'a praça que fecha');
    deslizou(qf, 'g5', 'a aberta que ocupa o lugar');

    // as divisórias de data em todas as colunas
    const dias = (praca, k) => coluna(p, praca, k).locator('.prod-dia:not(.prod-secao)').evaluateAll((ds) => ds.map((d) => `${d.querySelector('.prod-dia-botao > span').textContent}${d.hasAttribute('data-recolhido') ? ` (recolhida, ${d.querySelector('.prod-conta')?.textContent})` : ''}`));
    assert.deepEqual(await dias('SP', 'entrada'), ['ontem', prazo(-2)], 'a Entrada pelo dia em que o card entrou');
    // #402: o Ponto Final (as artes todas prontas) está "Em aprovação": vai para a seção no topo, sem a divisória do dia
    assert.deepEqual(await dias('SP', 'produzindo'), [], 'a Produzindo só com o card em aprovação: sem divisória');
    assert.deepEqual(await textos(coluna(p, 'SP', 'produzindo').locator('.prod-secao')), ['Em aprovação'], 'o card em aprovação na seção (aberta: a conta só na recolhida, como os dias)');
    // #408: o fio depois da data na mesma cor do texto da data
    const fios = await p.locator('.prod-dia-nome').evaluateAll((ns) => ns.map((n) => [getComputedStyle(n).color, getComputedStyle(n, '::after').backgroundColor]));
    assert.ok(fios.length && fios.every(([cor, fio]) => cor === fio), `o fio na cor da data (${JSON.stringify(fios)})`);
    assert.deepEqual(await dias('G5', 'produzindo'), [prazo(2)], 'a Produzindo sem prazo, pela exibição');
    assert.deepEqual(await dias('G5', 'entregue'), ['ontem', `${prazo(-5)} (recolhida, 1)`], 'o Entregue com 7 dias, os mais antigos recolhidos');
    assert.equal(await cardDe(p, 'Jogo Antigo').count(), 0, 'o card do dia recolhido fora da tela');
    // abrir a recolhida: o card abre a vaga
    await coluna(p, 'G5', 'entregue').locator('.prod-dia[data-recolhido] .prod-dia-botao').click();
    await cardDe(p, 'Jogo Antigo').waitFor();
    await quieta(p);
    // recolher a do Entrada (ontem): o card fecha a vaga, e a divisória mostra o dia e a contagem
    await coluna(p, 'SP', 'entrada').locator('.prod-dia').first().locator('.prod-dia-botao').click();
    await cardDe(p, 'Festa na Praça').waitFor({ state: 'detached' });
    await quieta(p);
    assert.deepEqual(await dias('SP', 'entrada'), ['ontem (recolhida, 2)', prazo(-2)], 'a recolhida mostra o dia e a contagem');
    await foto(p, 'computador-claro-divisorias');
    // lembradas por pessoa
    await p.reload();
    await p.locator('.prod-bloco').first().waitFor();
    await quieta(p);
    assert.deepEqual(await dias('SP', 'entrada'), ['ontem (recolhida, 2)', prazo(-2)], 'a divisória recolhida lembrada');
    assert.deepEqual(await dias('G5', 'entregue'), ['ontem', prazo(-5)], 'a aberta pela pessoa lembrada');
    // a outra pessoa vê como começa
    const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: EDU });
    await outra.p.locator('.prod-bloco').first().waitFor();
    await quieta(outra.p);
    assert.deepEqual(await outra.p.locator('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="entregue"] .prod-dia[data-recolhido]').count(), 1, 'a outra pessoa vê o Entregue como começa');
    await outra.ctx.close();
    // o vaivém das divisórias pelas Vagas
    await coluna(p, 'SP', 'entrada').locator('.prod-dia').nth(1).evaluate((d) => d.setAttribute('data-medir', 'vizinho'));
    const vaga = await movimentoDaVaga(p, { item: '.prod-bloco[data-praca="SP"] .prod-coluna[data-coluna="entrada"] .prod-card[data-producao]', vizinho: '[data-medir="vizinho"]', acao: () => coluna(p, 'SP', 'entrada').locator('.prod-dia').first().locator('.prod-dia-botao').click(), ms: 500 });
    assert.deepEqual(vagaSemSalto(vaga), [], 'a divisória abre a vaga dos cards, sem salto');
    await quieta(p);
    // devolve como estava
    await coluna(p, 'G5', 'entregue').locator('.prod-dia').nth(1).locator('.prod-dia-botao').click();
    await quieta(p);
    assert.deepEqual(erros, [], 'sem erro na página');
    await ctx.close();

    // as capturas: a designer e o editor, computador e celular, claro e escuro
    if (PASTA) {
      for (const email of [LIA, EDU]) assert.equal((await preferir({ 'producoes.dias': { 'G5/entregue/x': true } }, email)).status, 200);
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
        for (const [aparelho, opcoes] of [['computador', { viewport: { width: COMPUTADOR, height: 1000 } }], ['celular', { ...devices['iPhone 13'] }]])
          for (const tema of ['light', 'dark']) {
            const nome = `${funcao}-${aparelho}-${tema === 'dark' ? 'escuro' : 'claro'}`;
            const a = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes', { email });
            await a.p.locator('.prod-bloco').first().waitFor();
            await quieta(a.p);
            if (aparelho === 'celular') await a.p.screenshot({ path: join(PASTA, `${nome}.png`), fullPage: true });
            else await foto(a.p, nome);
            assert.deepEqual(await rolagemNosCantos(a.p), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
            assert.deepEqual(await checksVerdes(a.p), [], `${nome}: nenhum check verde`);
            await semRolagemDeLado(a.p, nome);
            assert.deepEqual(a.erros, [], `${nome}: sem erro na página`);
            await a.ctx.close();
          }
      await ladoALado(navegador, PASTA, 'computador-claro', ['designer-computador-claro', 'editor-computador-claro']);
      // os 5 estilos, claro e escuro
      for (const e of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
        for (const tema of ['light', 'dark']) {
          assert.equal((await preferir({ 'tema.estilo': e })).status, 200);
          const a = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema, deviceScaleFactor: 2 });
          await a.p.locator('.prod-bloco').first().waitFor();
          await foto(a.p, `estilo-${e}-${tema === 'dark' ? 'escuro' : 'claro'}`);
          assert.deepEqual(await rolagemNosCantos(a.p), [], `${e}: nenhuma barra de rolagem sobre canto arredondado`);
          await a.ctx.close();
        }
      // as Produções da edição
      for (const tema of ['light', 'dark']) {
        const a = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema, deviceScaleFactor: 2 }, '#/editor/producoes', { email: EDU });
        await a.p.locator('.prod-bloco, .prod-lendo, .prod-falha').first().waitFor();
        await foto(a.p, `edicao-computador-${tema === 'dark' ? 'escuro' : 'claro'}`);
        await a.ctx.close();
      }
    }
  } finally {
    db.prepare("DELETE FROM producoes WHERE id IN ('f284-pronta', 'f284-antiga')").run();
    for (const id of escondidas) arquivar.run(0, id);
    for (const email of [LIA, EDU]) await preferir(limpo, email);
  }
  console.log('ok: #284: as recolhidas numa pilha à esquerda, com o visual de sempre (a vazia não abre, as alças na mesma altura), o abrir e o fechar deslizando, as divisórias de data recolhíveis e lembradas, e "2/2 artes"');
}

/**
 * #282, as capturas: as Produções com os blocos dos Filmes e dos VTs (as praças sem opção no Trello) abertos, o Pedido
 * avulso pedido no bloco dos Filmes (o seletor de praças, sem o corte na esquerda), o card da sessão com a designer que
 * ele ganhou do card do filme (a designer e o editor, lado a lado) e a lista de praças da Configuração (a linha da G5).
 * Computador e celular, claro e escuro, em FOTOS_282. Com ANTES=1, o código de antes (os blocos e as praças dele).
 */
async function asFotosDo282(navegador, url, db, app) {
  const PASTA = process.env.FOTOS_282;
  const ANTES = process.env.ANTES === '1';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  // os cards (fictícios): dois VTs, o card da prévia com a designer (em Produzindo) e o card da sessão do IBMS, ligado
  // ao filme, com a designer que veio do card do filme
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, atracao, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('f282-vt-rio', `RIO VT CONVENÇÃO ${dm(5)}`, 'RJ', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['ABERTURA', 'ENCERRAMENTO']), card(70), null, null, null, agoraIso, agoraIso);
  inserir.run('f282-vt-g5', `VT UPFRONT ${dm(6)}`, 'G5', 'entrada', '[]', JSON.stringify(['VINHETA']), card(71), null, null, null, agoraIso, agoraIso);
  inserir.run('f282-previa', `SUPERCINE ${dm(3)} - FILME FICTÍCIO (2020)`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['TÍTULO', 'HOJE', 'AMANHÃ']), card(72), 'recFilmeFicticio', 'FILME FICTÍCIO (2020)', null, agoraIso, agoraIso);
  inserir.run('f282-sessao', `SESSÃO DE SÁBADO ${dm(2)} - ESPOSA DE MENTIRINHA`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['TÍTULO', 'CARTÃO']), card(73), 'recFilmeEsposa', 'ESPOSA DE MENTIRINHA (2011)', null, agoraIso, agoraIso);
  // a sessão no cadastro das atrações, com a key do começo da claquete (fictícia)
  await app.modulos().vocabulario.renovar([{ nome: 'Sessão de Sábado', chaves: ['SESSÃO DE SÁBADO'] }]);
  try {
    db.prepare("UPDATE producoes SET card_de_filme = 1, etiquetas_trello = '[\"Filmes\"]' WHERE id = 'f282-previa'").run();
  } catch {
    /* antes do #282, sem as etiquetas: o card de filme pelo vínculo */
  }
  const preferir = (prefs, email = LIA) => fetch(`${url.replace(/\/$/, '')}/api/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const TELAS = [
    ['computador', { viewport: { width: 1600, height: 1000 } }],
    ['celular', devices['iPhone 13']],
  ];
  const blocosSemOpcao = ANTES ? ['+filmes', '+vts'] : ['FILMES', 'VTS'];
  for (const [tela, opcoes] of TELAS)
    for (const tema of ['light', 'dark']) {
      const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      // as Produções, com os blocos dos Filmes e dos VTs abertos (as outras praças fechadas, menos a G5)
      for (const email of [LIA, EDU]) await preferir({ 'producoes.recolhidos': ['RJ', 'SP', 'INTER'], 'producoes.ordem': [], 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.campanha': null, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } }, email);
      {
        try {
          db.prepare('DELETE FROM rascunhos_do_pedido').run();
        } catch {
          /* sem rascunho guardado */
        }
        const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes');
        await p.locator('.prod-bloco').first().waitFor();
        for (const b of blocosSemOpcao) {
          const fechado = p.locator(`.prod-bloco.recolhido[data-praca="${b}"]`);
          if (await fechado.count()) {
            await fechado.click();
            await p.locator(`.prod-bloco[data-praca="${b}"]:not(.recolhido)`).waitFor();
          }
        }
        await quieta(p);
        if (tela === 'celular') await p.locator(`.prod-bloco[data-praca="${blocosSemOpcao[0]}"]`).scrollIntoViewIfNeeded();
        await p.screenshot({ path: join(PASTA, `producoes-${nome}.png`) });
        await ctx.close();
      }
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]]) {
        // o Pedido avulso no bloco dos Filmes: o seletor das praças
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.prod-bloco').first().waitFor();
          try {
            db.prepare('DELETE FROM rascunhos_do_pedido').run();
          } catch {
            /* sem rascunho guardado */
          }
          const doBloco = p.locator(`.prod-bloco[data-praca="${blocosSemOpcao[0]}"]:not(.recolhido) .prod-pedir`);
          const fechado = p.locator(`.prod-bloco.recolhido[data-praca="${blocosSemOpcao[0]}"]`);
          if (!ANTES && (await fechado.count())) {
            await fechado.click();
            await doBloco.waitFor();
          }
          const botao = !ANTES && (await doBloco.count()) ? doBloco : p.getByRole('button', { name: '+ pedido' }).first();
          await botao.scrollIntoViewIfNeeded();
          await botao.click();
          const painel = p.getByRole('dialog');
          await painel.locator('.pedido-avulso .cu-pracas, .pedido-avulso .cu-praca').first().waitFor();
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await painel.getByRole('textbox', { name: 'A claquete do pedido' }).fill(`SUPERCINE ${dm(3)}`);
          await p.waitForLoadState('networkidle');
          await capturarOCardEm(p, join(PASTA, `${funcao}-pedido-${nome}.png`));
          await p.keyboard.press('Escape');
          await p.keyboard.press('Escape');
          await ctx.close();
        }
        // o card da sessão: a atração da sessão e a designer que veio do card do filme
        {
          try {
            db.prepare('DELETE FROM rascunhos_do_pedido').run();
          } catch {
            /* sem rascunho guardado */
          }
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.prod-bloco').first().waitFor();
          const sessao = cardDe(p, 'SESSÃO DE SÁBADO').locator('.prod-claquete');
          await sessao.scrollIntoViewIfNeeded();
          await sessao.click();
          const cartao = p.getByRole('dialog');
          await cartao.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await p.waitForLoadState('networkidle');
          await capturarOCardEm(p, join(PASTA, `${funcao}-card-${nome}.png`));
          await ctx.close();
        }
      }
      // a lista de praças da Configuração (a chefe, administradora): a linha da G5 e as praças novas
      {
        const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/configuracao/trello', { email: CHEFE });
        await p.locator('.cfg-praca').first().waitFor();
        await quieta(p);
        await p.locator('.cfg-pracas').screenshot({ path: join(PASTA, `configuracao-pracas-${nome}.png`) });
        await ctx.close();
      }
    }
  for (const peca of ['pedido', 'card']) await ladoALado(navegador, PASTA, `${peca}-computador-claro`, [`designer-${peca}-computador-claro`, `editor-${peca}-computador-claro`]);
}

/**
 * #283, o pôster do filme no card aberto, no card resumido e na lista, alinhado pelo topo da claquete. O card da atração
 * da sessão (Sessão de Sábado) tem o card do filme anexado no Trello de mentira (pelo shortLink): abrir o card lê o anexo
 * (só leituras: nada é escrito no Trello) e o card ganha o pôster desse filme, na lista e no card aberto; a atração e a
 * praça continuam as da sessão. O card da semana (vários filmes, os títulos na lista) fica sem pôster, com a claquete na
 * largura inteira. O pôster (o mesmo nos três lugares) começa no topo do texto da claquete. Designer e editor, no
 * computador e no celular, claro e escuro; as capturas (com FOTOS_283) e as imagens lado a lado. Com ANTES=1, só as
 * capturas do código de antes (sem as conferências).
 */
/** Um fuso em que agora é outro dia, e não o de Brasília (#437): 17 horas à frente (das 7h de Brasília em diante, já é
    amanhã) ou 8 horas atrás (até as 8h de Brasília, ainda é ontem). Um dos dois sempre vale. */
function fusoEmOutroDia() {
  const diaEm = (fuso) => new Date().toLocaleDateString('en-CA', { timeZone: fuso });
  const fuso = ['Pacific/Kiritimati', 'Pacific/Pago_Pago'].find((f) => diaEm(f) !== diaEm('America/Sao_Paulo'));
  assert.ok(fuso, 'um fuso em que agora é outro dia');
  return fuso;
}

async function asFotosDo283(navegador, url, db, api, chamadasAoTrello, app) {
  const PASTA = process.env.FOTOS_283 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  // o pôster do filme (fictício), guardado no PROMeiro como a cópia do pôster
  {
    const ctx = await navegador.newContext({ viewport: { width: 400, height: 500 } });
    const p = await ctx.newPage();
    await p.setContent(`<div id="poster" style="width:260px;height:380px;display:grid;place-items:end center;padding-bottom:40px;box-sizing:border-box;background:linear-gradient(160deg,#f4b740,#d9480f 55%,#3b1d5a);font:800 34px/1 system-ui,sans-serif;color:#fff;text-align:center">O GRANDE<br>FICTÍCIO</div>`);
    const dados = await p.locator('#poster').screenshot();
    await ctx.close();
    db.prepare("DELETE FROM anexos WHERE tipo = 'poster' AND chave = 'recFicticio283'").run();
    db.prepare("INSERT INTO anexos (id, tipo, chave, nome, mime, dados, origem, em, conferido_em) VALUES ('poster-283', 'poster', 'recFicticio283', 'recFicticio283.png', 'image/png', ?, 'previa', ?, ?)").run(dados, agoraIso, agoraIso);
  }
  // os cards (fictícios): o card do filme (o da prévia, nos Filmes), o da atração da sessão (na G5, com o card do filme
  // anexado no Trello) e o card da semana, com vários filmes
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, card_id, filme_id, filme_titulo, atracao, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('f283-previa', `SESSÃO DE SÁBADO ${dm(0)} - O GRANDE FICTÍCIO (2001)`, 'G5', 'entrada', '[]', JSON.stringify(['TÍTULO', 'HOJE']), card(76), 'recFicticio283', 'O GRANDE FICTÍCIO (2001)', null, agoraIso, agoraIso);
  inserir.run('f283-sessao', `SESSÃO DE SÁBADO ${dm(0)}`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['TÍTULO', 'CARTÃO']), card(77), null, null, null, agoraIso, agoraIso);
  inserir.run('f283-semana', `SESSÃO DA TARDE ${dm(1)} A ${dm(5)} - TÍTULOS`, 'G5', 'entrada', '[]', JSON.stringify(['TÍTULO']), card(78), null, null, null, agoraIso, agoraIso);
  try {
    db.prepare("UPDATE producoes SET card_de_filme = 1, etiquetas_trello = '[\"Filmes\"]' WHERE id IN ('f283-previa', 'f283-semana')").run();
  } catch {
    /* antes do #282, sem as etiquetas */
  }
  // a sessão no cadastro das atrações do PROMeiro, com a key do começo da claquete (fictícia). #437: desde o #423 e o
  // #432 o reconhecimento lê o cadastro do PROMeiro (o PROMeiro manda; o Teable recebe a cópia), e a atração posta só
  // no vocabulário, como este passo fazia, não vale mais: o card da sessão ficava com o filme como atração
  {
    const comoChefe = { 'cf-access-authenticated-user-email': CHEFE };
    const ja = (await (await fetch(`${api}/cadastros`, { headers: comoChefe })).json()).atracoes.some((x) => x.nome === 'Sessão de Sábado');
    if (!ja) {
      const r = await fetch(`${api}/cadastros/atracoes`, { method: 'POST', headers: { ...comoChefe, 'content-type': 'application/json' }, body: JSON.stringify({ nome: 'Sessão de Sábado', keys: ['SESSÃO DE SÁBADO'], categoria: 'Filmes', acervo: 'proprio', campos: {}, outra: true }) });
      assert.ok(r.ok, `a Sessão de Sábado no cadastro das atrações (${r.status} ${await r.text()})`);
    }
  }
  SHORT_LINKS.set('GrFc2830', card(76));
  ANEXOS_NO_TRELLO.set(card(77), [{ url: 'https://trello.com/1/cards/x/attachments/y/download/roteiro.pdf' }, { url: 'https://trello.com/c/GrFc2830/76-o-grande-ficticio' }]);
  // o roteiro da sessão na agenda da fila (o card resumido), ligado ao card da sessão
  const cab = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': CHEFE };
  const hojeIso = new Date(agora).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const metaDaSessao = { claquete: `SESSÃO DE SÁBADO ${dm(0)}`, titulo: `SESSÃO DE SÁBADO ${dm(0)}`, programa: '', tipoPrograma: 'filme', dataExibicao: hojeIso, capitulo: null, edicao: '', praca: 'G5', redator: 'Rita Sousa', editor: 'Edu Lopes', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho' };
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO DA SESSÃO.' }] }] };
  const r = await fetch(`${api}/roteiros/f283rot`, { method: 'PUT', headers: cab, body: JSON.stringify({ roteiro: { id: 'f283rot', meta: metaDaSessao, doc, revisao: 1, criadoEm: agoraIso, atualizadoEm: agoraIso, publico: true }, nArtes: 2 }) });
  assert.ok(r.ok, `o roteiro da sessão: ${r.status}`);
  const t = await fetch(`${api}/roteiros/f283rot/trello`, { method: 'POST', headers: cab, body: JSON.stringify({ jaEsta: { card: card(77) } }) });
  assert.ok(t.ok, `o roteiro da sessão no card: ${t.status}`);
  const ANDAMENTO_283 = { f283rot: { status: ['PRODUZINDO'], designers: ['Lia Moraes'], entregue: false, entrega: null, entrada: agoraIso, producao: 'f283-sessao' } };

  const preferir = (prefs, email = LIA) => fetch(`${url.replace(/\/$/, '')}/api/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  for (const email of [LIA, EDU]) await preferir({ 'producoes.recolhidos': ['RJ', 'SP', 'INTER', 'VTS'], 'producoes.ordem': [], 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.campanha': null, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' } }, email);
  /** O topo do texto da primeira linha da claquete (o das maiúsculas) e o do pôster ao lado dela (px). */
  const alinhamento = (raiz, seletorDoTexto) =>
    raiz.evaluate((e, sel) => {
      const img = e.querySelector('.prod-poster');
      const texto = e.querySelector(sel);
      if (!img || !texto) return null;
      const no = document.createTreeWalker(texto, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.textContent.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP) }).nextNode();
      const faixa = document.createRange();
      faixa.setStart(no, 0);
      faixa.setEnd(no, 1);
      const letra = faixa.getBoundingClientRect();
      // o topo das maiúsculas (o que o olho vê como o topo do texto): a caixa da letra começa na subida da fonte, acima dele
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = getComputedStyle(no.parentElement).font;
      const m = ctx.measureText('H');
      const poster = img.getBoundingClientRect();
      return { poster: poster.top, texto: letra.top + (letra.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent - m.actualBoundingBoxAscent, carregou: img.complete && img.naturalWidth > 0, esquerda: poster.right <= letra.left };
    }, seletorDoTexto);
  const conferirAlinhado = (a, onde) => {
    if (ANTES) return;
    assert.ok(a, `${onde}: o pôster ao lado da claquete`);
    assert.ok(a.carregou, `${onde}: o pôster carregou`);
    assert.ok(a.esquerda, `${onde}: o pôster à esquerda da claquete`);
    assert.ok(Math.abs(a.poster - a.texto) <= 1.5, `${onde}: o pôster alinhado pelo topo do texto da claquete (pôster ${a.poster.toFixed(1)}, texto ${a.texto.toFixed(1)})`);
  };
  const TELAS = [
    ['computador', { viewport: { width: 1600, height: 1000 } }],
    ['celular', devices['iPhone 13']],
  ];
  const trelloAntes = chamadasAoTrello.length;
  for (const [tela, opcoes] of TELAS)
    for (const tema of ['light', 'dark']) {
      const nome = `${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]]) {
        // o card aberto da sessão: o pôster do filme anexado, ao lado da claquete
        {
          const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.prod-bloco').first().waitFor();
          const sessao = p.locator('.prod-card[data-producao="f283-sessao"]');
          await sessao.scrollIntoViewIfNeeded();
          await sessao.locator('.prod-claquete').click();
          const cartao = p.getByRole('dialog');
          await cartao.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          await p.waitForLoadState('networkidle');
          if (!ANTES) await cartao.locator('.cu-com-poster .prod-poster').waitFor();
          await p.waitForFunction(() => [...document.querySelectorAll('.card-aberto .prod-poster')].every((i) => i.complete));
          conferirAlinhado(await alinhamento(cartao.locator('.cu-cabeca'), '.cu-titulo-h'), `${funcao}, ${nome}: o card aberto`);
          if (!ANTES) {
            // a atração e a praça continuam as da sessão (o filme é só o vínculo)
            assert.equal((await cartao.locator('.cu-praca').first().textContent()).trim(), 'G5', `${funcao}, ${nome}: a praça da sessão`);
            assert.equal((await cartao.locator(':is(.cu-ficha, .cu-cab-atracao) .pa-valor').first().textContent()).trim(), 'Sessão de Sábado', `${funcao}, ${nome}: a atração da sessão`);
            const vaza = await cartao.locator('.cu-com-poster').evaluate((e) => {
              const caixa = e.getBoundingClientRect();
              return [...e.querySelectorAll('.cu-titulo, .cu-linha > *')].map((x) => x.getBoundingClientRect()).filter((r) => r.width && r.right > caixa.right + 1).length;
            });
            assert.equal(vaza, 0, `${funcao}, ${nome}: nada vaza do cabeçalho com o pôster`);
            assert.deepEqual(erros, [], `${funcao}, ${nome}: sem erro na página`);
          }
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${funcao}-card-aberto-${nome}.png`));
          await ctx.close();
        }
        // a lista: o pôster da sessão (depois de aberta) e o do card do filme, alinhados; o card da semana sem pôster
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          await p.locator('.prod-bloco').first().waitFor();
          const filmes = p.locator('.prod-bloco.recolhido[data-praca="FILMES"]');
          if (await filmes.count()) {
            await filmes.click();
            await p.locator('.prod-bloco[data-praca="FILMES"]:not(.recolhido)').waitFor();
          }
          await quieta(p);
          await p.waitForFunction(() => [...document.querySelectorAll('.prod-poster')].every((i) => i.complete));
          const sessao = p.locator('.prod-card[data-producao="f283-sessao"]');
          const previa = p.locator('.prod-card[data-producao="f283-previa"]');
          const semana = p.locator('.prod-card[data-producao="f283-semana"]');
          conferirAlinhado(await alinhamento(sessao, '.prod-claquete-texto'), `${funcao}, ${nome}: a sessão na lista`);
          conferirAlinhado(await alinhamento(previa, '.prod-claquete-texto'), `${funcao}, ${nome}: o card do filme na lista`);
          if (!ANTES) {
            assert.equal(await semana.locator('.prod-poster, .prod-identidade').count(), 0, `${funcao}, ${nome}: o card da semana sem pôster`);
            // sem pôster, a claquete usa a largura inteira do card
            const larguras = await semana.evaluate((e) => {
              const c = e.querySelector('.prod-claquete').getBoundingClientRect();
              const st = getComputedStyle(e);
              return { claquete: c.width, card: e.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight) };
            });
            assert.ok(larguras.claquete >= larguras.card - 1, `${funcao}, ${nome}: a claquete sem pôster na largura inteira (${larguras.claquete} de ${larguras.card})`);
          }
          if (PASTA && funcao === 'designer') {
            await sessao.scrollIntoViewIfNeeded();
            await p.screenshot({ path: join(PASTA, `lista-${nome}.png`) });
            const blocos = p.locator('.prod-bloco[data-praca="G5"], .prod-bloco[data-praca="FILMES"]');
            if (tela === 'computador') {
              const caixas = await blocos.evaluateAll((es) => es.map((e) => e.getBoundingClientRect().toJSON()));
              const x = Math.min(...caixas.map((c) => c.x));
              const y = Math.min(...caixas.map((c) => c.y));
              await p.screenshot({ path: join(PASTA, `lista-blocos-${nome}.png`), clip: { x, y, width: Math.max(...caixas.map((c) => c.right)) - x, height: Math.min(900, Math.max(...caixas.map((c) => c.bottom)) - y) } });
            }
          }
          await ctx.close();
        }
        // o card da agenda da fila (#455: o completo, direto): o mesmo pôster ao lado da claquete. #437: o "hoje" da Agenda é o de
        // Brasília em qualquer fuso (antes, #411, era o do aparelho: das 21h à meia-noite de Brasília, no fuso do
        // servidor de teste, o dia da sessão já era "passado" e começava fechado, #413). O navegador abre num fuso em
        // que agora é outro dia, e o dia da sessão (hojeIso, o de Brasília) tem que estar aberto
        {
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, timezoneId: fusoEmOutroDia() }, '#/designer', { email });
          await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO_283 }));
          await p.reload();
          await p.waitForSelector('.secao-trello .sanfona');
          await p.waitForTimeout(900);
          await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
          const abrirCard = p.locator('.secao-trello .sanfona [data-card="f283rot"] .card-semana-abrir');
          await abrirCard.scrollIntoViewIfNeeded();
          await abrirCard.click();
          // #455: o card da Agenda com a Produção abre direto o card completo (sem o resumido)
          const resumo = p.locator('.card-aberto');
          await resumo.locator('.cu-corpo-do-card').waitFor({ timeout: 8000 });
          await p.waitForLoadState('networkidle');
          await p.locator('.card-aberto').evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))));
          if (!ANTES) await resumo.locator('.cu-com-poster .prod-poster').waitFor();
          await p.waitForFunction(() => [...document.querySelectorAll('.card-aberto .prod-poster')].every((i) => i.complete));
          conferirAlinhado(await alinhamento(resumo.locator('.cu-cabeca').first(), '.cu-titulo-h'), `${funcao}, ${nome}: o card da Agenda, completo`);
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${funcao}-card-resumido-${nome}.png`));
          await ctx.close();
        }
      }
    }
  // abrir o card só lê o Trello (o card com os anexos e o id do shortLink): nada escrito, nada anexado
  if (!ANTES) assert.deepEqual(chamadasAoTrello.slice(trelloAntes).filter((c) => !c.startsWith('GET ')), [], 'o pôster não escreve nada no Trello');
  if (PASTA) for (const peca of ['card-aberto', 'card-resumido']) await ladoALado(navegador, PASTA, `${peca}-computador-claro`, [`designer-${peca}-computador-claro`, `editor-${peca}-computador-claro`]);
}

/**
 * #260, o jogo único das capturas do card aberto: o mesmo card (a Festa na Praça), completo e mínimo, nas visões da
 * designer e do editor, no computador e no celular, no claro e no escuro, e as imagens lado a lado (a designer à
 * esquerda, o editor à direita). Em cada uma, as regras do card: nada vaza nem rola para o lado, nenhuma barra de
 * rolagem sobre canto arredondado, nenhum check verde, nenhuma unha, nenhum texto explicativo (a zona de soltar é só o
 * ícone), os valores da ficha no mesmo x, a divisória antes da ficha no celular e nenhuma linha solta no pé. As capturas
 * vão para FOTOS (ou CAPTURAS); sem nenhuma das duas, só as conferências.
 */
async function oJogoDeFotos(navegador, url, db, api, itensDe) {
  const PASTA = process.env.FOTOS || CAPTURAS;
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  // o Edu é da edição (o papel): o card dele é o do editor
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', '', 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor'").run(EDU, new Date().toISOString());
  // a saída ajustada à mão, longa e sem separador (o truncamento), e duas subpastas
  const ajusteLongo = JSON.stringify({ saida: '/Volumes/EDIT_IN_PLACE/PROMO/cdesign_promocional_longo_sem_separador_nenhum_0123456789_abcdefghijklmnopqrstuvwxyz/{atracao}', subpastas: [{ rotulo: 'SERVIÇO', caminho: 'SERVIÇO' }, { rotulo: 'CRÉDITOS FINAIS', caminho: '{ano}\\CRÉDITOS FINAIS' }] });
  const lista = itensDe(card(2));
  // o checklist do card é relido no máximo a cada 10 s: espera antes de abrir de novo
  const esperarAReleitura = () => new Promise((ok) => setTimeout(ok, 11_000));
  const enviarAnexo = async (nome, mime, buffer) => {
    const r = await fetch(`${api}/producoes/anexo?producao=${festaId}`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': mime, 'x-arquivo': encodeURIComponent(nome) }, body: buffer });
    assert.equal(r.status, 200, `o anexo ${nome}`);
  };
  const estados = {
    async minimo() {
      db.prepare("UPDATE producoes SET atracao = 'Festa na Praça', designers = '[]', descricao = '', caminhos_a_mao = NULL WHERE id = ?").run(festaId);
      const hoje = lista.find((i) => i.name === 'HOJE') ?? { id: 'itM1', name: 'HOJE' };
      lista.splice(0, lista.length, { ...hoje, state: 'incomplete' });
      db.prepare("UPDATE producoes SET artes = '[\"HOJE\"]', artes_marcadas = '[]', artes_novas = '[]', artes_apagadas = '[]', artes_renomeadas = '{}' WHERE id = ?").run(festaId);
      for (const a of db.prepare("SELECT id FROM anexos WHERE tipo = 'card'").all()) db.prepare('DELETE FROM anexos WHERE id = ?').run(a.id);
      await esperarAReleitura();
    },
    async completo() {
      db.prepare("UPDATE producoes SET atracao = 'Festa na Praça', designers = '[\"Lia Moraes\"]', descricao = ?, caminhos_a_mao = ? WHERE id = ?").run(
        'Atenção ao **logo novo** da festa: usar a versão _2026_ que veio por e-mail.\n\nA locução fecha em 30 segundos; o selo A12 entra no fim.',
        ajusteLongo,
        festaId,
      );
      lista.splice(0, lista.length,
        { ...(lista.find((i) => i.name === 'HOJE') ?? { id: 'itF1', name: 'HOJE' }), state: 'complete' },
        { id: 'itF2', name: 'AMANHÃ', state: 'incomplete' },
        { id: 'itF3', name: 'DOMINGO', state: 'incomplete' },
        { id: 'itF4', name: 'ALTERAÇÃO: SORTEIO DIA 13', state: 'incomplete' },
        { id: 'itF5', name: 'ALTERAÇÃO: TROCAR O SELO PARA A12', state: 'complete' },
      );
      await esperarAReleitura();
      await enviarAnexo('roteiro-festa-na-praca-versao-final.pdf', 'application/pdf', PDF_DE_MENTIRA);
      await enviarAnexo('logo-novo-2026.pdf', 'application/pdf', PDF_DE_MENTIRA);
    },
  };
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }],
    ['celular', { ...devices['iPhone 13'], deviceScaleFactor: 2 }],
  ];
  const tirou = new Map();
  const falhas = [];
  for (const estado of ['minimo', 'completo']) {
    await estados[estado]();
    for (const funcao of ['designer', 'editor'])
      for (const [tela, opcoes] of TELAS)
        for (const tema of ['light', 'dark']) {
          const nome = `${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}-${estado}`;
          const celular = tela === 'celular';
          const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email: funcao === 'designer' ? LIA : EDU });
          const tocar = (l) => (celular ? l.tap() : l.click());
          // nada espera para sempre: a regra que falha diz onde
          p.setDefaultTimeout(15_000);
          await p.locator('.prod-bloco').first().waitFor();
          const sp = p.locator('.prod-bloco.recolhido[data-praca="SP"]');
          if (await sp.count()) {
            await tocar(sp);
            await p.locator('.prod-bloco:not(.recolhido)[data-praca="SP"]').waitFor();
          }
          const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
          await festa.scrollIntoViewIfNeeded();
          await tocar(festa);
          const painel = p.getByRole('dialog');
          await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          await painel.locator('.caminhos-do-card .cda-caminho').first().waitFor({ state: 'attached' });
          if (estado === 'completo') await painel.locator('.cu-anexo:not(.roteiro)').first().waitFor({ state: 'attached' });
          // o card cresce do card clicado: as medidas depois do movimento (a animação cancelada também conta como fim)
          await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
          await p.waitForTimeout(300);
          await p.mouse.move(2, 2);
          // a captura sai mesmo com uma regra quebrada (para ver), e a falha conta no fim
          assert.equal(await painel.locator('.cu').getAttribute('data-funcao'), funcao, `${nome}: a visão de quem olha`);
          await conferirOCard({ p, painel, nome, funcao, estado, celular }).catch((e) => falhas.push(e.message));
          if (PASTA) await capturarOCardEm(p, join(PASTA, `${nome}.png`));
          tirou.set(nome, true);
          assert.deepEqual(erros, [], `${nome}: sem erro na página`);
          await ctx.close();
        }
  }
  if (PASTA)
    for (const estado of ['completo', 'minimo'])
      for (const tela of ['computador', 'celular'])
        for (const tema of ['claro', 'escuro'])
          await ladoALado(navegador, PASTA, `${tela}-${tema}-${estado}`, [`designer-${tela}-${tema}-${estado}`, `editor-${tela}-${tema}-${estado}`]);
  assert.deepEqual(falhas, [], 'as regras do card em todas as capturas');
  console.log(`ok: o jogo único das capturas do card (${tirou.size}${PASTA ? `, e os lados a lados, em ${PASTA}` : ''})`);
}

/**
 * #301: a linha dos títulos das colunas das artes ("arte", "complexidade" e "IA"), alinhada às colunas, e a IA de cada
 * arte desligada (o brilho parado, "uso de IA" no title e no aria-label), que não faz nada ao clicar; sem alterações, a
 * lista delas não tem títulos.
 */
async function asColunasDasArtes(painel, nome, chamadasAoTrello, db) {
  const secao = painel.locator('.cu-secao[data-secao="artes"]');
  const titulos = secao.locator('.pa-titulos');
  assert.equal(await titulos.count(), 1, `${nome}: a linha dos títulos das artes`);
  assert.deepEqual((await titulos.locator('.pa-titulo').allInnerTexts()).map((t) => t.trim().toLowerCase()), ['arte', 'complexidade', 'ia'], `${nome}: os títulos das colunas`);
  assert.equal(await painel.locator('.cu-secao[data-secao="alteracoes"] .pa-titulos').count(), 0, `${nome}: sem alterações, sem títulos`);
  const ias = secao.locator('.pa-arte .pa-ia');
  assert.equal(await ias.count(), await secao.locator('.pa-arte').count(), `${nome}: a IA em cada arte`);
  for (const ia of await ias.all()) {
    assert.ok(await ia.isDisabled(), `${nome}: a IA desligada`);
    assert.equal(await ia.getAttribute('title'), 'uso de IA');
    assert.equal(await ia.getAttribute('aria-label'), 'uso de IA');
    assert.equal(await ia.locator('svg').count(), 1, `${nome}: o brilho na IA`);
  }
  // alinhados às colunas: o "arte" no começo da bolinha; #441: na grade, o "complexidade" e o "IA" centrados sobre o fogo e
  // o brilho.
  // A medida espera o fim do movimento do card (#307): o card que ainda cresce do card da lista (a escala) desalinhava
  // as medidas em até 2 px, conforme o instante (as animações sem fim, como o fogo, não contam)
  await painel.evaluate(() => Promise.all(document.getAnimations().filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime)).map((a) => a.finished.catch(() => {}))));
  const linha = secao.locator('.pa-arte').first();
  const [arte, cx, ia, b, fogo, brilho] = await Promise.all([titulos.locator('.pa-titulo-arte'), titulos.locator('.pa-titulo-cx'), titulos.locator('.pa-titulo-ia'), linha.locator('.b'), linha.locator('.cx'), linha.locator('.pa-ia')].map((l) => l.boundingBox()));
  assert.ok(Math.abs(arte.x + 4 - b.x) <= 2, `${nome}: "arte" sobre a bolinha (${arte.x}, ${b.x})`);
  assert.ok(Math.abs(cx.x + cx.width / 2 - (fogo.x + fogo.width / 2)) <= 1, `${nome}: "complexidade" sobre o fogo (${cx.x + cx.width / 2}, ${fogo.x + fogo.width / 2})`);
  assert.ok(Math.abs(ia.x + ia.width / 2 - (brilho.x + brilho.width / 2)) <= 1, `${nome}: "IA" sobre o brilho`);
  // os títulos não se encostam: o texto do "complexidade" termina antes do "IA" e começa depois do "arte"
  const [txtArte, txtCx, txtIa] = await titulos.locator('.pa-titulo').evaluateAll((l) => l.map((e) => { const r = document.createRange(); r.selectNodeContents(e); const c = r.getBoundingClientRect(); return { x: c.left, fim: c.right }; }));
  assert.ok(txtArte.fim < txtCx.x && txtCx.fim < txtIa.x, `${nome}: os títulos sem encostar (${JSON.stringify([txtArte, txtCx, txtIa])})`);
  // o brilho no centro do botão: a tinta (o getBBox do desenho, na tela), não só a caixa do svg (o #298)
  const centro = await secao.locator('.pa-arte .pa-ia').first().evaluate((bt) => {
    const svg = bt.querySelector('svg');
    const caixa = svg.getBBox();
    const m = svg.getScreenCTM();
    const r = bt.getBoundingClientRect();
    return { dx: m.a * (caixa.x + caixa.width / 2) + m.e - (r.left + r.width / 2), dy: m.d * (caixa.y + caixa.height / 2) + m.f - (r.top + r.height / 2) };
  });
  assert.ok(Math.abs(centro.dx) <= 0.5 && Math.abs(centro.dy) <= 0.5, `${nome}: o brilho no centro do botão (${JSON.stringify(centro)})`);
  // #441: na grade, os títulos sempre por extenso (a coluna tem a largura do maior entre o título e o ícone), com o nome
  // no title
  const estreito = await titulos.evaluate(async (t) => {
    t.style.width = '200px';
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const ve = (s) => [...t.querySelectorAll(s)].map((e) => getComputedStyle(e).display !== 'none');
    const r = { textos: ve('.pa-titulo-cx .pa-titulo-texto, .pa-titulo-ia .pa-titulo-texto'), icones: ve('.pa-titulo-cx .pa-titulo-icone, .pa-titulo-ia .pa-titulo-icone'), titles: [...t.querySelectorAll('.pa-titulo-cx, .pa-titulo-ia')].map((e) => e.title) };
    t.style.width = '';
    return r;
  });
  assert.deepEqual(estreito, { textos: [true, true], icones: [false, false], titles: ['complexidade', 'uso de IA'] }, `${nome}: os títulos por extenso`);
  // o clique na IA não faz nada: nada vai ao Trello e nada muda na Produção
  const antes = db.prepare("SELECT artes, artes_marcadas, fogo_das_artes FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get();
  const chamadas = chamadasAoTrello.length;
  await ias.first().click({ force: true });
  await painel.page().waitForTimeout(300);
  assert.equal(chamadasAoTrello.length, chamadas, `${nome}: a IA não chama o Trello`);
  assert.deepEqual(db.prepare("SELECT artes, artes_marcadas, fogo_das_artes FROM producoes WHERE claquete LIKE 'Novela Sinfonia%'").get(), antes, `${nome}: a IA não guarda nada`);
}

/** As regras do card numa captura (#260). */
async function conferirOCard({ p, painel, nome, funcao, estado, celular }) {
  assert.deepEqual(await rolagemNosCantos(p), [], `${nome}: nenhuma barra de rolagem sobre canto arredondado`);
  assert.deepEqual(await checksVerdes(p), [], `${nome}: nenhum check verde`);
  assert.deepEqual([...(await letraAMao(p)), ...(await textosInclinados(p))], [], `${nome}: nenhum check verde · sem letra à mão nem texto torto (#262)`);
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
  const unhas = await painel.evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1; }).map((e) => e.className));
  assert.deepEqual(unhas, [], `${nome}: nenhuma unha`);
  // #301: os títulos das colunas e a IA só para quem tem o fogo (a designer), um por lista com itens; dentro do card
  const listas = await painel.locator('.cu-secao[data-secao="artes"], .cu-secao[data-secao="alteracoes"]').evaluateAll((l) => l.filter((s) => s.querySelector('.pa-arte')).length);
  assert.equal(await painel.locator('.pa-titulos').count(), funcao === 'designer' ? listas : 0, `${nome}: os títulos das colunas`);
  assert.equal(await painel.locator('.pa-ia').count(), funcao === 'designer' ? await painel.locator('.pa-arte').count() : 0, `${nome}: a IA em cada arte`);
  for (const t of await painel.locator('.pa-titulos').all()) {
    const fora = await t.evaluate((e) => { const c = e.getBoundingClientRect(); return [...e.querySelectorAll('.pa-titulo > *, .pa-titulo-arte')].filter((x) => { const r = x.getBoundingClientRect(); return r.width && (r.left < c.left - 0.5 || r.right > c.right + 0.5); }).map((x) => x.textContent); });
    assert.deepEqual(fora, [], `${nome}: os títulos das colunas não vazam`);
  }
  // #441: as seções numa coluna só (a da direita, ou a rolagem do celular), na ordem de cada função; Anexos em lista
  const ordem = await painel.locator(':is(.cu-lado-rola, .cu-rola) > .cu-secao[data-secao]').evaluateAll((l) => l.map((e) => e.dataset.secao));
  assert.deepEqual(ordem.filter((s) => !['descricao', 'texto', 'edicao', 'roteiro'].includes(s)), funcao === 'designer' ? ['artes', 'alteracoes', 'caminhos', 'anexos'] : ['caminhos', 'artes', 'alteracoes', 'anexos'], `${nome}: a ordem das seções (${ordem})`);
  const anexos = painel.locator('.cu-secao[data-secao="anexos"]');
  if (!(await anexos.evaluate((e) => e.classList.contains('fechada')))) {
    assert.equal(await anexos.locator('.cu-anexos.lista').count(), 1, `${nome}: os anexos em lista`);
    const ordem = await anexos.locator('.cu-anexos > *').evaluateAll((l) => l.map((e) => (e.classList.contains('cu-soltar') ? 'soltar' : e.querySelector('.cu-anexo, [data-anexo]') || e.classList.contains('cu-anexo') ? (e.matches('.roteiro') || e.querySelector('.roteiro') ? 'roteiro' : 'anexo') : '?')));
    // #349: o roteiro não entra nos anexos (abre pelo "Ver" da seção Roteiro)
    assert.ok(!ordem.includes('roteiro'), `${nome}: sem o roteiro nos anexos (${ordem})`);
    if (funcao === 'designer') assert.equal(ordem.at(-1), 'soltar', `${nome}: a zona de soltar no fim`);
  }
  // nenhum texto explicativo: a zona de soltar só com o ícone; nada de "nenhuma", "ninguém" e "fora da Pauta"
  for (const t of await painel.locator('.cu-soltar').allInnerTexts()) assert.equal(t.trim(), '', `${nome}: a zona de soltar só com o ícone`);
  assert.doesNotMatch(await painel.innerText(), /\bnenhuma\b|\bningu[eé]m\b|fora da Pauta|Cole uma imagem|Escolher um arquivo/, `${nome}: sem texto explicativo`);
  // o risco da arte feita cobre o texto inteiro
  for (const b of await painel.locator('li.pa-arte.marcada .riscado-mao').all()) {
    const [texto, risco] = await b.evaluate((e) => [e.firstElementChild.getBoundingClientRect(), e.querySelector('path')?.getBBox()].map((r) => (r ? { x: r.x, width: r.width } : null)));
    assert.ok(risco && risco.width >= texto.width - 1, `${nome}: o risco cobre o texto (${JSON.stringify({ texto, risco })})`);
  }
  // os valores da ficha começam no mesmo x (o texto da Atração, a bolinha da pessoa, o "+")
  const xs = await painel.locator('.cu-ficha dd').evaluateAll((l) =>
    l.map((dd) => {
      const alvo = dd.querySelector('.cu-valor > span, .campanha, .cu-bolinha, .cu-mais svg');
      if (!alvo) return null;
      const r = alvo.getBoundingClientRect();
      // o "+" desenha o traço a 5/24 do ícone
      return Math.round((alvo.tagName === 'svg' ? r.left + (r.width * 5) / 24 : r.left) * 2) / 2;
    }),
  );
  const valores = xs.filter((x) => x !== null);
  assert.ok(Math.max(...valores) - Math.min(...valores) <= 3.5, `${nome}: os valores da ficha no mesmo x (${xs})`);
  // a Descrição alinhada com o conteúdo das outras seções
  const desc = painel.locator('.cu-secao[data-secao="descricao"] .cu-descricao-texto, .cu-mais-descricao .botao-texto').first();
  if (await desc.count()) {
    const x = (await desc.boundingBox()).x;
    const corpo = (await painel.locator(':is(.cu-lado-rola, .cu-rola) > .cu-secao:not([data-secao="descricao"]):not([data-secao="texto"]):not(.fechada) > .cu-corpo').first().boundingBox()).x;
    assert.ok(Math.abs(x - corpo) <= 1, `${nome}: a Descrição alinhada com o conteúdo (${x}, ${corpo})`);
  }
  // #441: a ficha na cabeça (no celular também, sem a seção da ficha); o pé sempre com a linha do tempo
  assert.equal(await painel.locator('.cu-secao-ficha').count(), 0, `${nome}: a ficha na cabeça`);
  assert.equal(await painel.locator('.cu-pe .cu-pe-tempo').count(), 1, `${nome}: a linha do tempo no pé`);
  // o selo junto do tempo (na linha da versão do texto, ou na linha do texto recolhido)
  const [tempo, selo] = await Promise.all(['.cu-tempo-da-chamada', '.cu-selo'].map((s) => painel.locator(`.cu-corpo-do-card ${s}`).first().boundingBox()));
  if (tempo && selo) assert.ok(Math.abs(tempo.y - selo.y) <= 4, `${nome}: o selo na linha do tempo`);
  // na linha PRAZO, cada item começa depois do "·"; nada para fora da linha
  const comeco = await painel.locator('.cu-linha-prazo').evaluate((l) => { const x0 = l.getBoundingClientRect().left; return [...l.children].map((e) => e.getBoundingClientRect().left - x0); });
  for (const x of comeco) assert.ok(x >= -1, `${nome}: nada para fora na linha PRAZO (${comeco})`);
  // os caminhos: o "…" só quando falta espaço (a raiz é a primeira a sair, inteira), e todos com o copiar
  for (const c of await painel.locator('.caminhos-do-card .cda-caminho').all()) {
    const texto = c.locator('.cdc-texto');
    const visivel = (await c.locator('.cdc-linha').innerText()).trim();
    const cortado = (await texto.getAttribute('data-cortado')) !== null;
    assert.equal(visivel.startsWith('…'), cortado, `${nome}: o "…" só quando não cabe (${visivel})`);
    // cortado só porque o caminho inteiro (a cópia que mede, sem o "…") não cabe na largura de verdade
    const [inteiro, largura, n] = await texto.evaluate((e) => { const l = [...e.querySelectorAll('.cdc-medida [data-parte]')]; return [l.reduce((t, p) => t + p.offsetWidth, 0), e.clientWidth, l.length]; });
    // (a conta arredonda 1px por parte)
    assert.ok(cortado ? inteiro + 2 * n > largura - 1 : inteiro <= largura, `${nome}: o corte pela largura (${visivel}: ${inteiro} em ${largura})`);
    assert.equal(await c.locator('.copiar-caminho-icone').count(), 1, `${nome}: o copiar em todos os caminhos`);
  }
  // no card mínimo, no computador, a Saída cabe: aparece inteira, com a raiz
  if (estado === 'minimo' && !celular) {
    const saida = await painel.locator('.cda-saida .cdc-linha').textContent();
    assert.equal(saida, '\\\\arte-ficticia\\PROMO\\OUTPUT\\FESTA NA PRAÇA', `${nome}: a Saída inteira, com a raiz`);
    assert.equal(saida, await painel.locator('.cda-saida .cdc-texto').getAttribute('aria-label'), `${nome}: a Saída à vista é o caminho inteiro`);
  }
  assert.equal(await painel.locator('.cda-base .cdc-falta').count(), 0, `${nome}: a categoria das bases, do cadastro`);
  if (estado === 'completo') {
    // a "Alteração" automática na primeira abertura depois da mudança no checklist
    assert.equal(await painel.locator('.cu-sobre .etiqueta-do-card', { hasText: 'Alteração' }).count(), 1, `${nome}: a etiqueta "Alteração"`);
    // #391: o "N no texto · M a produzir" só no title do contador
    assert.equal(await painel.locator('.cu-secao[data-secao="artes"] .cu-no-texto').count(), 0, `${nome}: sem o "N no texto" à vista`);
    assert.match(await painel.locator('.cu-secao[data-secao="artes"] .cu-contas').getAttribute('title'), /^\d+ no texto · 1 a produzir$/, `${nome}: as artes do texto`);
  }
}

/**
 * #350: o balão das campanhas do card aberto. O "+" da linha Campanhas abre o balão inteiro, por cima do card e sem
 * corte (cada canto dele é dele mesmo, no computador e no celular), e o "+ Nova campanha" funciona: com a busca vazia,
 * pede o nome (o campo vira o nome da nova); com o texto buscado, cria com ele. A campanha nova já liga o card, e a
 * caixinha desfaz (a campanha criada sai junto). Nas visões designer e editor, claro e escuro. Com CAPTURAS_350=pasta,
 * as capturas (com ANTES=1, as do código de antes, sem conferir).
 */
async function oBalaoDaCampanha(navegador, url, db, api) {
  const ANTES = process.env.ANTES === '1';
  const PASTA = process.env.CAPTURAS_350 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const prefixo = ANTES ? 'antes' : 'depois';
  db.prepare('DELETE FROM campanhas_producoes').run();
  db.prepare('DELETE FROM campanhas').run();
  const festaId = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get().id;
  const visao = async (funcao) => {
    db.prepare('UPDATE usuarios SET papel = ?, pracas = NULL WHERE email = ?').run(funcao === 'editor' ? 'admin' : 'designer', LIA);
    const r = await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ area: funcao === 'editor' ? 'editor' : 'designer' }) });
    assert.equal(r.status, 200, `a área da ${funcao}`);
  };
  const parar = (p) => p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
  const foto = async (p, nome) => PASTA && (await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  /** O balão inteiro: dentro da janela, e cada canto (um pouco para dentro) é do próprio balão, sem nada cortando. */
  const inteiro = async (p, nome) => {
    const r = await p.locator('.menu-ligar').first().evaluate((el) => {
      const b = el.getBoundingClientRect();
      const d = 6;
      const cantos = [[b.left + d, b.top + d], [b.right - d, b.top + d], [b.left + d, b.bottom - d], [b.right - d, b.bottom - d]];
      return { caixa: { x: b.left, y: b.top, w: b.width, h: b.height }, janela: [innerWidth, innerHeight], cortados: cantos.filter(([x, y]) => !el.contains(document.elementFromPoint(x, y))).map((c) => c.map(Math.round).join(',')) };
    });
    const [w, h] = r.janela;
    assert.ok(r.caixa.x >= 0 && r.caixa.y >= 0 && r.caixa.x + r.caixa.w <= w + 0.5 && r.caixa.y + r.caixa.h <= h + 0.5, `${nome}: o balão dentro da janela (${JSON.stringify(r.caixa)})`);
    assert.deepEqual(r.cortados, [], `${nome}: o balão inteiro, por cima, sem corte (${JSON.stringify(r.caixa)})`);
  };
  const ligadas = () => db.prepare('SELECT c.nome FROM campanhas_producoes l JOIN campanhas c ON c.id = l.campanha_id WHERE l.producao_id = ? AND c.apagada_em IS NULL').all(festaId).map((x) => x.nome);
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  for (const funcao of ['designer', 'editor'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        await visao(funcao);
        const nome = `${prefixo}-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 }, '#/designer/producoes');
        p.setDefaultTimeout(15_000);
        const tocar = (l) => (celular ? l.tap() : l.click());
        await abrirAsPracas(p, ['SP'], celular);
        const festa = cardDe(p, 'Festa na Praça').locator('.prod-claquete');
        await festa.scrollIntoViewIfNeeded();
        await tocar(festa);
        const painel = p.getByRole('dialog');
        await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
        const mais = painel.getByRole('button', { name: 'Ligar a uma campanha' });
        await mais.waitFor();
        await parar(p);
        await mais.evaluate((e) => e.scrollIntoView({ block: 'center' }));
        await p.waitForTimeout(200);
        await tocar(mais);
        await p.locator('.menu-ligar input').waitFor();
        await parar(p);
        await p.waitForTimeout(250);
        await foto(p, `${nome}-balao`);
        if (!ANTES) await inteiro(p, nome);
        // a busca vazia: o "+ Nova campanha" pede o nome
        const campanha = `Verão ${funcao === 'designer' ? 'da Vila' : 'do Morro'} ${celular ? 'Celular' : 'Mesa'} ${tema === 'dark' ? 'Noite' : 'Dia'}`;
        await tocar(p.getByRole('button', { name: '+ Nova campanha' }));
        await p.waitForTimeout(250);
        await foto(p, `${nome}-nova`);
        if (ANTES) {
          await ctx.close();
          continue;
        }
        const campo = p.getByRole('textbox', { name: 'Nome da nova campanha' });
        await campo.waitFor();
        assert.ok(await campo.evaluate((e) => e === document.activeElement), `${nome}: o foco no nome da nova`);
        await inteiro(p, `${nome} (o nome)`);
        await campo.fill(campanha);
        await p.waitForTimeout(150);
        await foto(p, `${nome}-nome`);
        await p.keyboard.press('Enter');
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor();
        await p.locator('.desfazer', { hasText: campanha }).waitFor();
        await foto(p, `${nome}-criou`);
        assert.deepEqual(ligadas(), [campanha], `${nome}: a nova ligada ao card`);
        // o desfazer tira a ligação e a campanha criada
        await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor({ state: 'detached' });
        await p.waitForFunction(() => !document.querySelector('.desfazer:not(.saindo)'));
        // (o desfazer vai ao servidor depois de a etiqueta sair: espera a resposta)
        const ate = async (f) => { for (let i = 0; i < 50 && !f(); i++) await p.waitForTimeout(100); return f(); };
        assert.ok(await ate(() => !ligadas().length), `${nome}: o desfazer tira a ligação`);
        assert.ok(await ate(() => db.prepare('SELECT COUNT(*) n FROM campanhas WHERE nome = ? AND apagada_em IS NULL').get(campanha).n === 0), `${nome}: o desfazer tira a campanha criada`);
        // com o texto buscado: cria com ele
        await tocar(mais);
        await p.locator('.menu-ligar input').fill(campanha);
        await tocar(p.getByRole('button', { name: '+ Nova campanha' }));
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor();
        assert.deepEqual(ligadas(), [campanha], `${nome}: a buscada vira a nova, ligada`);
        await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
        await painel.locator('.campanhas-do-card .campanha', { hasText: campanha }).waitFor({ state: 'detached' });
        assert.deepEqual(await checksVerdes(p), [], `${nome}: nenhum check verde`);
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${nome}: nada rola para o lado`);
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  if (PASTA) await ladoALado(navegador, PASTA, `${prefixo}-computador-claro`, [`${prefixo}-designer-computador-claro-balao`, `${prefixo}-editor-computador-claro-balao`]);
  db.prepare('DELETE FROM campanhas_producoes').run();
  db.prepare('DELETE FROM campanhas').run();
  await visao('designer');
  console.log('ok: #350, o balão das campanhas inteiro, por cima, e o "+ Nova campanha" (pede o nome, cria com a busca, liga, desfaz)');
}

/**
 * #350, as Produções: a carga (a barrinha) na cabeça do bloco do Kanban, a mesma da Lista; os títulos das colunas da
 * Lista (no celular, não); as linhas da Lista alinhadas pelo meio; o nome longo na cabeça do bloco numa linha só, sem
 * passar por cima das colunas (os 5 estilos, claro e escuro, computador e celular); e os Filmes e os VTs como praças:
 * por designer, o filme e o VT vão para o designer que pegou. Com CAPTURAS_350=pasta, as capturas (com ANTES=1, as do
 * código de antes, sem conferir).
 */
async function asProducoesDo350(navegador, url, db, api) {
  const ANTES = process.env.ANTES === '1';
  const PASTA = process.env.CAPTURAS_350 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const prefixo = ANTES ? 'antes' : 'depois';
  const LONGO = 'William Bertrand Albuquerque de Souza';
  const agoraIso = new Date().toISOString();
  db.prepare("UPDATE usuarios SET papel = 'designer', pracas = NULL WHERE email = ?").run(LIA);
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Festa na Praça%'").run(JSON.stringify([LONGO]));
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ? WHERE claquete LIKE 'Filme da Tarde%'").run(JSON.stringify(['Dora Lima']));
  db.prepare("INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?)").run('e2e-vt-350', `VT Upfront Enzo ${dm(6)}`, 'G5', 'produzindo', JSON.stringify(['Enzo Prado']), agoraIso, agoraIso);
  const preferir = (prefs) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(prefs) });
  const visao = (visualizacao, agrupamento) => preferir({ 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao, agrupamento } });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.screenshot({ path: join(PASTA, `${prefixo}-${nome}.png`) }));
  const falhas = [];
  const conferir = async (nome, f) => {
    if (ANTES) return;
    try {
      await f();
    } catch (e) {
      falhas.push(`${nome}: ${e.message}`);
    }
  };
  /** A cabeça de cada bloco aberto: o nome numa linha só e nada por cima das colunas. */
  const cabecas = (p) =>
    p.locator('.prod-bloco:not(.recolhido)').evaluateAll((bs) =>
      bs.map((b) => {
        const h = b.querySelector('.prod-bloco-topo h2').getBoundingClientRect();
        const topo = b.querySelector('.prod-bloco-topo').getBoundingClientRect();
        const colunas = b.querySelector('.prod-colunas').getBoundingClientRect();
        const sigla = b.querySelector('.prod-sigla');
        const linha = parseFloat(getComputedStyle(sigla).lineHeight) || parseFloat(getComputedStyle(sigla).fontSize);
        return { bloco: b.dataset.praca, umaLinha: sigla.getBoundingClientRect().height <= linha * 1.5, porCima: h.bottom > colunas.top + 1, dentro: h.right <= topo.right + 0.5, title: b.querySelector('.prod-bloco-topo h2').title };
      }),
    );
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', { ...devices['iPhone 13'] }],
  ];
  const estilo = (e) => preferir({ 'tema.estilo': e });
  for (const e of ['classico', 'gradientes', 'careta', 'retro', 'cyber'])
    for (const [tela, opcoes] of TELAS)
      for (const tema of ['light', 'dark']) {
        const nome = `${e}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
        const celular = tela === 'celular';
        assert.equal((await estilo(e)).status, 200);
        // o Kanban por designer: o nome longo, o filme e o VT com o designer
        assert.equal((await visao('kanban', 'designer')).status, 200);
        const { ctx, p, erros } = await abrir(navegador, url, { ...opcoes, colorScheme: tema, deviceScaleFactor: 2 });
        p.setDefaultTimeout(15_000);
        await p.locator('.prod-bloco').first().waitFor();
        await quieta(p);
        await foto(p, `kanban-designer-${nome}`);
        await conferir(`${nome}, Kanban por designer`, async () => {
          const cs = await cabecas(p);
          assert.ok(cs.some((c) => c.title.includes(LONGO)), `o bloco do nome longo, com o nome inteiro no title (${JSON.stringify(cs)})`);
          for (const c of cs) assert.ok(c.umaLinha && !c.porCima && c.dentro, `a cabeça do bloco ${c.bloco}: uma linha, nada por cima das colunas (${JSON.stringify(c)})`);
          assert.equal(await p.locator('.prod-bloco[data-praca^="praca:"]').count(), 0, 'por designer, sem os blocos dos Filmes e dos VTs');
          assert.equal(await p.locator('.prod-bloco[data-praca="designer:DORA LIMA"] .prod-card', { hasText: 'Filme da Tarde' }).count(), 1, 'o filme no bloco da Dora');
          assert.equal(await p.locator('.prod-bloco[data-praca="designer:ENZO PRADO"] .prod-card', { hasText: 'VT Upfront Enzo' }).count(), 1, 'o VT no bloco do Enzo');
          assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'nada rola para o lado');
        });
        if (e === 'classico') {
          // o Kanban por praça: a carga na cabeça do bloco, a mesma peça da Lista
          assert.equal((await visao('kanban', 'praca')).status, 200);
          await p.reload();
          await p.locator('.prod-bloco').first().waitFor();
          await quieta(p);
          await foto(p, `kanban-praca-${nome}`);
          await conferir(`${nome}, Kanban por praça`, async () => {
            assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-bloco-topo .prod-carga').count()) > 0, 'a carga na cabeça do bloco');
            assert.ok((await p.locator('.prod-bloco:not(.recolhido) .prod-bloco-topo .prod-barra').count()) > 0, 'a barrinha na cabeça do bloco');
            for (const c of await cabecas(p)) assert.ok(c.umaLinha && !c.porCima && c.dentro, `a cabeça do bloco ${c.bloco} (${JSON.stringify(c)})`);
          });
          // a Lista por praça: os títulos das colunas (no celular, não) e as linhas pelo meio
          assert.equal((await visao('lista', 'praca')).status, 200);
          await p.reload();
          await p.locator('.prod-grupo').first().waitFor();
          await quieta(p);
          await foto(p, `lista-praca-${nome}`);
          await conferir(`${nome}, Lista por praça`, async () => {
            const titulos = p.locator('.prod-grupo:not([data-recolhido]) .prod-lista-titulos').first();
            if (celular) assert.equal(await titulos.isVisible(), false, 'no celular, sem os títulos');
            else {
              assert.deepEqual((await titulos.locator('.pa-titulo').allInnerTexts()).map((t) => t.toLowerCase()), ['claquete · atração', 'designer · redator', 'artes · prazo', 'etapa']);
              const desalinhadas = await p.locator('.prod-grupos .prod-card.linha').evaluateAll((cs) =>
                cs
                  .filter((c) => c.getBoundingClientRect().height > 0)
                  .flatMap((c) => {
                    const r = c.getBoundingClientRect();
                    const meio = (e) => (e ? (e.getBoundingClientRect().top + e.getBoundingClientRect().bottom) / 2 : null);
                    const [pe, quem] = [c.querySelector(':scope > .prod-pe'), c.querySelector(':scope > .prod-quem')];
                    // (os designers e o redator juntos: o meio do par, do topo de um ao pé do outro)
                    const pessoas = pe && quem ? (pe.getBoundingClientRect().top + quem.getBoundingClientRect().bottom) / 2 : meio(pe ?? quem);
                    const centro = (r.top + r.bottom) / 2;
                    const fora = [['pessoas', pessoas], ['status', meio(c.querySelector(':scope > .prod-status'))], ['artes', meio(c.querySelector(':scope > .prod-linha'))]].filter(([, m]) => m !== null && Math.abs(m - centro) > 4);
                    return fora.length ? [`${c.querySelector('.prod-claquete-texto')?.textContent}: ${fora.map(([n, m]) => `${n} ${Math.round(m - centro)}`).join(', ')}`] : [];
                  }),
              );
              assert.deepEqual(desalinhadas, [], 'tudo pelo meio da linha');
              // os títulos sobre as colunas: o das pessoas começa onde começam os designers
              const [tPessoas, designers] = await Promise.all([titulos.locator('.pa-titulo').nth(1).boundingBox(), p.locator('.prod-grupo:not([data-recolhido]) .prod-card.linha > .prod-pe').first().boundingBox()]);
              assert.ok(Math.abs(tPessoas.x - designers.x) <= 2, `o título "designer · redator" sobre os designers (${tPessoas.x} × ${designers.x})`);
            }
          });
        }
        assert.deepEqual(erros, [], `${nome}: sem erro na página`);
        await ctx.close();
      }
  await estilo('classico');
  await visao('kanban', 'praca');
  db.prepare("DELETE FROM producoes WHERE id = 'e2e-vt-350'").run();
  if (falhas.length) throw new Error(`#350:\n${falhas.join('\n')}`);
  console.log('ok: #350, a carga na cabeça do Kanban, os títulos e o meio da Lista, o nome longo numa linha (5 estilos), os Filmes e os VTs com o designer');
}

/** Duas capturas lado a lado (a designer à esquerda, o editor à direita), com o nome de cada uma em cima. */
async function ladoALado(navegador, pasta, sufixo, [esquerda, direita]) {
  const { readFileSync } = require('node:fs');
  const img = (n) => `data:image/png;base64,${readFileSync(join(pasta, `${n}.png`)).toString('base64')}`;
  const ctx = await navegador.newContext({ viewport: { width: 1200, height: 800 } });
  const p = await ctx.newPage();
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>
    body { margin: 0; background: #fff; font: 700 28px system-ui, sans-serif; color: #111; }
    .lado { display: flex; gap: 40px; align-items: flex-start; padding: 24px; width: max-content; }
    figure { margin: 0; display: grid; gap: 12px; }
    img { display: block; }
  </style><div class="lado">${[esquerda, direita].map((n) => `<figure><figcaption>${n.split('-')[0].toUpperCase()} · ${n.split('-').slice(1).join(' · ')}</figcaption><img src="${img(n)}"></figure>`).join('')}</div>`);
  await p.locator('img').evaluateAll((l) => Promise.all(l.map((i) => (i.complete ? null : new Promise((ok) => i.addEventListener('load', ok, { once: true }))))));
  // as imagens no tamanho delas (densidade 2: metade em CSS)
  await p.locator('img').evaluateAll((l) => l.forEach((i) => (i.style.width = `${i.naturalWidth / 2}px`)));
  await p.locator('.lado').screenshot({ path: join(pasta, `lado-a-lado-designer-editor-${sufixo}.png`) });
  await ctx.close();
}

/**
 * As capturas do #294 (antes e depois): o card aberto da Novela com os campos dos Caminhos sem atração e sem caminho digitado (e o autocompletar aberto), com
 * um caminho digitado (sem atração) e com a atração ligada, nas visões designer (a Lia) e editor (o Edu), no computador
 * e no celular, no claro e no escuro. O card inteiro e o recorte da seção. As capturas em FOTOS_294.
 */
async function asFotosDo294(navegador, url, db) {
  const PASTA = process.env.FOTOS_294;
  const PREFIXO = process.env.ANTES === '1' ? 'antes' : 'depois';
  mkdirSync(PASTA, { recursive: true });
  db.prepare("UPDATE usuarios SET papel = 'produtor' WHERE email = ?").run(LIA);
  const agoraIso = new Date().toISOString();
  db.prepare("INSERT INTO usuarios (email, nome, visto_em, papel, papel_por, papel_em) VALUES (?, 'Edu Lopes', ?, 'editor', 'teste', ?) ON CONFLICT (email) DO UPDATE SET papel = 'editor', nome = 'Edu Lopes', visto_em = excluded.visto_em").run(EDU, agoraIso, agoraIso);
  const ESTADOS = [
    ['sem-atracao', null, null],
    ['caminho-digitado', null, JSON.stringify({ saida: '\\\\arte-ficticia\\PROMO\\AVULSOS' })],
    ['com-atracao', 'Festa na Praça', null],
  ];
  const TELAS = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['celular', devices['iPhone 13']],
  ];
  for (const [estado, atracao, aMao] of ESTADOS) {
    db.prepare("UPDATE producoes SET atracao = ?, caminhos_a_mao = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(atracao, aMao);
    for (const [funcao, email] of [['designer', LIA], ['editor', EDU]])
      for (const [tela, opcoes] of TELAS)
        for (const tema of ['light', 'dark']) {
          const nome = `${PREFIXO}-${estado}-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}`;
          db.prepare("UPDATE producoes SET atracao = ?, caminhos_a_mao = ? WHERE claquete LIKE 'Novela Sinfonia%'").run(atracao, aMao);
          const { ctx, p } = await abrir(navegador, url, { ...opcoes, colorScheme: tema }, '#/designer/producoes', { email });
          p.setDefaultTimeout(15_000);
          await p.locator('.prod-bloco').first().waitFor();
          for (const sp of await p.locator('.prod-bloco.recolhido').all()) await sp.click().catch(() => {});
          const novela = cardDe(p, 'Novela Sinfonia').locator('.prod-claquete');
          await novela.scrollIntoViewIfNeeded();
          await (tela === 'celular' ? novela.tap() : novela.click());
          const painel = p.getByRole('dialog');
          await painel.locator(':is(.cu-colunas, .cu-corpo-do-card)').waitFor();
          const secao = painel.locator('.cu-secao[data-secao="caminhos"]');
          await secao.waitFor();
          if (await secao.evaluate((e) => e.classList.contains('fechada'))) await secao.locator('.cu-rotulo button').click();
          await p.waitForLoadState('networkidle');
          await p.locator('.card-aberto').evaluate((e) => Promise.race([Promise.allSettled(e.getAnimations({ subtree: true }).filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished)), new Promise((ok) => setTimeout(ok, 3000))]));
          await p.waitForTimeout(500);
          await capturarOCardEm(p, join(PASTA, `${nome}.png`));
          await secao.scrollIntoViewIfNeeded();
          await p.waitForTimeout(200);
          await secao.screenshot({ path: join(PASTA, `secao-${nome}.png`) });
          // o autocompletar aberto no campo vazio da saída (#294)
          if (PREFIXO === 'depois' && estado === 'sem-atracao' && funcao === 'designer') {
            const campo = secao.getByRole('combobox', { name: 'O caminho: Saída da arte' });
            await campo.click();
            await campo.pressSequentially('ar');
            await campo.press('Tab');
            await secao.getByRole('option').first().waitFor();
            await p.waitForTimeout(300);
            await capturarOCardEm(p, join(PASTA, `${PREFIXO}-sugestoes-${funcao}-${tela}-${tema === 'dark' ? 'escuro' : 'claro'}.png`));
          }
          await ctx.close();
        }
  }
  db.prepare("UPDATE producoes SET atracao = NULL, caminhos_a_mao = NULL WHERE claquete LIKE 'Novela Sinfonia%'").run();
}

async function capturarOCardEm(p, caminho) {
  const { width } = p.viewportSize();
  const alto = await p.evaluate(() => {
    const r = document.querySelector('.card-aberto-rolar');
    return r ? r.scrollHeight + (innerWidth > 600 ? 140 : 0) : innerHeight;
  });
  const antes = p.viewportSize().height;
  await p.setViewportSize({ width, height: Math.max(antes, Math.ceil(alto)) });
  await p.waitForTimeout(450);
  await p.screenshot({ path: caminho });
  await p.setViewportSize({ width, height: antes });
}

void principal();

/**
 * #402, as Produções na C3 (o protótipo do #398, "cores fortes"): a Produzindo 1,5 vez mais larga e a Entregue com a
 * largura da Entrada; a Entrada clara e a Produzindo e a Entregue tingidas a 24%, com todo texto a 4,5:1 ou mais (medido
 * na tela, nos dois temas e nas três larguras); o card com a claquete em 15 px, as etiquetas no topo, o redator com a
 * folha e a lista das artes com até 5 e o "+N" (que abre sem abrir o card); as bolinhas dos designers, que se afastam no
 * hover, e com 4 ou mais, 2 e o "+N"; o Entregue numa linha. O "+" pega (Entrada → Produzindo) e junta (em Produzindo),
 * os dois com desfazer, e o Trello de mentira recebe o membro e a saída dele. No computador e no tablet, sem as setas (o
 * arrasto e ← e →, com o foco acompanhando o card); no celular, as setas. As praças recolhidas do mesmo tamanho, a sigla
 * com reticências e o nome no title. Nada vaza, sem unha nem check verde. Com CAPTURAS_402=pasta, as capturas
 * (designer e editor, computador, tablet e celular, claro e escuro). E a seção "Em aprovação" no topo da Produzindo: o
 * rótulo de grupo com a Conta, só com card nela, os cards em aprovação embaixo dele e os outros depois, com as divisórias
 * por dia; soltar um card da Entrada nela leva o card a Produzindo sem mudar o status (nas três larguras).
 */
async function aC3(navegador, url, db, api, chamadasAoTrello) {
  const PASTA = process.env.CAPTURAS_402 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.waitForTimeout(250), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  // o palco: as Produções do começo, com a Novela (Produzindo, dois designers, 8 artes, 2 feitas, uma etiqueta), um card
  // da Lia em Produzindo (sem card), um na Entrada do G5 e um entregue com quatro designers
  const guardadas = db.prepare('SELECT * FROM producoes').all();
  const DO_COMECO = ['Show da Noite', 'Festa na Praça', 'Cozinha de Vó', 'Novela Sinfonia', 'Jogo Final', 'Jogo Antigo', 'Filme da Tarde'];
  const arquivar = db.prepare('UPDATE producoes SET arquivada = 1 WHERE id = ?');
  for (const l of guardadas) if (!l.arquivada && !DO_COMECO.some((c) => l.claquete.startsWith(c))) arquivar.run(l.id);
  db.prepare("UPDATE producoes SET etapa = 'entrada', designers = '[]' WHERE claquete LIKE 'Festa na Praça%' OR claquete LIKE 'Show da Noite%' OR claquete LIKE 'Cozinha de Vó%' OR claquete LIKE 'Filme da Tarde%'").run();
  const OITO = ['HOJE', 'AMANHÃ', 'CAPÍTULO FINAL', 'LOGO APÓS O JORNAL', 'SEXTA 22H', 'AO VIVO DO TEATRO', 'ESPECIAL DE FIM DE ANO', 'NO APP E NA TV'];
  // (as artes que os passos de antes incluíram, apagaram ou renomearam saem: a lista é só a do palco)
  db.prepare("UPDATE producoes SET etapa = 'produzindo', designers = ?, artes = ?, artes_marcadas = ?, etiquetas_trello = ?, artes_novas = '[]', artes_apagadas = '[]', artes_renomeadas = '{}' WHERE claquete LIKE 'Novela Sinfonia%'").run(JSON.stringify(['Dora Lima', 'Enzo Prado']), JSON.stringify(OITO), JSON.stringify(['HOJE', 'AMANHÃ']), JSON.stringify(['AGUARDANDO MATERIAL']));
  db.prepare("UPDATE producoes SET etapa = 'entregue', entrega_em = ? WHERE claquete LIKE 'Jogo Final%'").run(ha(1));
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, artes_marcadas, card_id, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c3-seu', `Rádio Aberta ${dm(2)}`, 'G5', 'produzindo', JSON.stringify(['Lia Moraes']), JSON.stringify(['AO VIVO', 'DOMINGO 16H', 'SÓ AQUI']), JSON.stringify(['AO VIVO']), null, ha(1), null, null, agoraIso, agoraIso);
  // a seção "Em aprovação" (#402): o card com todas as artes feitas leva a etiqueta automática
  inserir.run('c3-aprovacao', `Show Final ${dm(3)}`, 'G5', 'produzindo', JSON.stringify(['Dora Lima']), JSON.stringify(['HOJE', 'AMANHÃ']), JSON.stringify(['HOJE', 'AMANHÃ']), card(9), ha(2), null, null, agoraIso, agoraIso);
  inserir.run('c3-entrada', `Viagem Sonora ${dm(3)}`, 'G5', 'entrada', '[]', JSON.stringify(['HOJE 23H', 'AMANHÃ 23H']), '[]', null, ha(0), null, null, agoraIso, agoraIso);
  inserir.run('c3-muitos', `Cozinha Nova ${dm(-1)}`, 'G5', 'entregue', JSON.stringify(['Dora Lima', 'Enzo Prado', 'Caio Prates', 'Lia Moraes']), JSON.stringify(['NOVO HORÁRIO']), JSON.stringify(['NOVO HORÁRIO']), null, ha(3), ha(0), null, agoraIso, agoraIso);
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'producoes.tamanhos': { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' }, 'tema.estilo': 'classico' };
  for (const email of [LIA, EDU]) assert.equal((await fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(limpo) })).status, 200, 'as preferências limpas');

  /** Todo texto do quadro contra o fundo de verdade atrás dele (a tela fotografada sem as letras; o fundo é a mediana da
      caixa): devolve o que fica abaixo de 4,5:1. */
  const contrasteDoQuadro = async (p) => {
    const pecas = await p.evaluate(() => {
      const fora = [];
      for (const e of document.querySelectorAll('.prod-blocos *')) {
        // o texto (o que tem letra direto nele), fora o decorativo escondido do leitor de tela (a alça ⠿, um ícone)
        if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || e.closest('[aria-hidden="true"]')) continue;
        const r = e.getBoundingClientRect();
        const cs = getComputedStyle(e);
        if (r.width < 1 || r.height < 1 || r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth || cs.visibility === 'hidden') continue;
        let opacidade = 1;
        for (let x = e; x; x = x.parentElement) opacidade *= Number(getComputedStyle(x).opacity);
        if (opacidade < 0.05) continue;
        // só o que está à vista (nada por cima)
        const cima = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        if (!cima || !(e.contains(cima) || cima.contains(e))) continue;
        // a bolinha (redonda, com a vizinha por cima de um lado): o fundo é o do miolo dela
        const miolo = e.classList.contains('cu-bolinha') ? 0.25 : 0;
        const x = Math.max(0, r.x + r.width * miolo);
        const y = Math.max(0, r.y + r.height * miolo);
        fora.push({ nome: `${e.className || e.tagName} "${e.textContent.trim().slice(0, 24)}"`, cor: cs.color, opacidade, caixa: { x, y, w: Math.min(r.width * (1 - 2 * miolo), innerWidth - x), h: Math.min(r.height * (1 - 2 * miolo), innerHeight - y) } });
      }
      return fora;
    });
    const sem = await p.addStyleTag({ content: '.prod-blocos, .prod-blocos * { color: transparent !important; -webkit-text-fill-color: transparent !important; } .prod-blocos svg, .riscado-mao svg, .camada-riscos { opacity: 0 !important; } .prod-blocos *, .prod-blocos *::before, .prod-blocos *::after { transition: none !important; animation: none !important; }' });
    await p.waitForTimeout(80);
    const imagem = (await p.screenshot()).toString('base64');
    await sem.evaluate((e) => e.remove());
    return p.evaluate(
      async ({ imagem, pecas }) => {
        const img = new Image();
        img.src = `data:image/png;base64,${imagem}`;
        await img.decode();
        const k = img.width / innerWidth;
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0);
        const luz = ([r, gg, b]) => [r, gg, b].map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
        const contraste = (a, b) => {
          const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
          return (x + 0.05) / (y + 0.05);
        };
        const ruins = [];
        for (const pc of pecas) {
          const { data } = g.getImageData(Math.round(pc.caixa.x * k), Math.round(pc.caixa.y * k), Math.max(1, Math.round(pc.caixa.w * k)), Math.max(1, Math.round(pc.caixa.h * k)));
          const canais = [[], [], []];
          for (let i = 0; i < data.length; i += 4) for (let j = 0; j < 3; j++) canais[j].push(data[i + j]);
          const fundo = canais.map((v) => v.sort((a, b) => a - b)[v.length >> 1]);
          const [r, gg, b, a = 1] = pc.cor.match(/[\d.]+/g).map(Number);
          const alfa = a * pc.opacidade;
          const tinta = [r, gg, b].map((v, i) => v * alfa + fundo[i] * (1 - alfa));
          const n = contraste(tinta, fundo);
          if (n < 4.5) ruins.push(`${pc.nome}: ${n.toFixed(2)}:1 (${pc.cor} sobre rgb(${fundo.join(' ')}))`);
        }
        return ruins;
      },
      { imagem, pecas },
    );
  };
  /** Nada vaza do card, nada de unha, nada de check verde. (#412: o que passa dentro do título de uma linha é cortado
      por ele, com as reticências: não vaza, e o título mesmo é medido) */
  const arrumado = async (p, onde) => {
    const vaza = await p.locator('.prod-card').evaluateAll((cs) => cs.flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.right > r.right + 1 || x.left < r.left - 1) && !e.parentElement.closest('.numa-linha'); }).map((e) => `${c.dataset.producao}: ${e.className}`); }));
    assert.deepEqual(vaza, [], `${onde}: nada vaza do card`);
    const unhas = await p.locator('.prod-blocos').evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
    assert.deepEqual(unhas, [], `${onde}: nada de unha`);
    assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de check verde`);
    await semRolagemDeLado(p, onde);
  };
  const larguras = (p, praca) => p.locator(`.prod-bloco[data-praca="${praca}"] .prod-coluna`).evaluateAll((cs) => Object.fromEntries(cs.map((c) => [c.dataset.coluna, c.getBoundingClientRect().width])));
  const lia = (c) => c.designers.includes('Lia Moraes');
  /** A Produzindo do G5: o rótulo "Em aprovação" com a Conta primeiro, o card em aprovação embaixo, depois os dias. */
  const aSecao = async (p, onde) => {
    const itens = () => coluna(p, 'G5', 'produzindo').locator('.prod-cards > .vaga-y:not(.saindo) > .vaga-dentro > *').evaluateAll((es) => es.map((e) => (e.classList.contains('prod-secao') ? `seção ${e.querySelector('.prod-dia-botao > span').textContent}${e.querySelector('.prod-conta') ? ` ${e.querySelector('.prod-conta').textContent}` : ''}` : e.classList.contains('prod-dia') ? 'dia' : e.querySelector('.prod-claquete').textContent.slice(0, 10))));
    assert.deepEqual((await itens()).slice(0, 3), ['seção Em aprovação', 'Show Final', 'dia'], `${onde}: a seção "Em aprovação" no topo da Produzindo (${await itens()})`);
    // #408: a seção recolhe como os dias (a mesma peça), com a contagem à vista quando recolhida, e abre de novo
    const botao = coluna(p, 'G5', 'produzindo').locator('.prod-secao .prod-dia-botao');
    await botao.click();
    await p.waitForFunction(() => !document.querySelector('.prod-bloco[data-praca="G5"] [data-coluna="produzindo"] .vaga-y.saindo'));
    assert.deepEqual((await itens()).slice(0, 2), ['seção Em aprovação 1', 'dia'], `${onde}: recolhida, a conta e nenhum card da seção (${await itens()})`);
    assert.equal(await botao.getAttribute('aria-expanded'), 'false');
    await botao.click();
    await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Show Final' }).waitFor();
    assert.deepEqual((await itens()).slice(0, 2), ['seção Em aprovação', 'Show Final'], `${onde}: aberta de novo`);
    await quieta(p);
    assert.equal(await coluna(p, 'SP', 'produzindo').locator('.prod-secao').count(), 0, `${onde}: sem card em aprovação, sem a seção`);
  };
  const doServidor = async (claquete) => {
    const t = await (await fetch(`${api}/producoes/por-praca`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
    return t.blocos.flatMap((b) => Object.values(b.colunas).flat()).find((c) => c.claquete.startsWith(claquete));
  };
  try {
    for (const tema of ['light', 'dark']) {
      // ---------- o computador ----------
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await quieta(p);
      await aSecao(p, `computador ${tema}`);
      const l = await larguras(p, 'G5');
      // #412: a Entregue começa compacta (mais estreita, com o card de uma linha). #454: as larguras fixas de cada tamanho (a
      // Produzindo no completo, 340 px; a Entrada no médio, 260 px; a Entregue no compacto, 170 px), não mais em frações
      assert.deepEqual(Object.fromEntries(Object.entries(l).map(([k, w]) => [k, Math.round(w)])), { entrada: 260, produzindo: 340, entregue: 170 }, `a Produzindo no completo, a Entrada no médio e a Entregue compacta, mais estreita (${JSON.stringify(l)})`);
      assert.deepEqual(await contrasteDoQuadro(p), [], `computador ${tema}: todo texto a 4,5:1 ou mais`);
      const novela = cardDe(p, 'Novela Sinfonia');
      assert.equal(await novela.locator('.prod-claquete').evaluate((e) => getComputedStyle(e).fontSize), '15px', 'a claquete em 15 px');
      assert.ok(await novela.evaluate((c) => !!(c.querySelector('.prod-etiquetas-topo').compareDocumentPosition(c.querySelector('.prod-claquete')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'as etiquetas no topo, antes da claquete');
      // as artes: 5 e o "+3 artes", que abre sem abrir o card
      assert.equal(await novela.locator('.prod-lista-artes li').count(), 5, 'até 5 artes à vista');
      assert.equal(await novela.locator('.prod-lista-artes li.feita .riscado-mao').count(), 2, 'as feitas riscadas à mão');
      await novela.getByRole('button', { name: '+3 artes' }).click();
      assert.equal(await novela.locator('.prod-lista-artes li').count(), 8, 'o "+3 artes" abre a lista toda');
      assert.equal(await p.locator('[role="dialog"]').count(), 0, 'o "+N" não abre o card');
      await novela.getByRole('button', { name: 'menos' }).click();
      assert.equal(await novela.locator('.prod-lista-artes li').count(), 5, 'e "menos" fecha');
      // as bolinhas: as iniciais na cor de cada um, sobrepostas, que se afastam no hover; com 4, 2 e o "+2"
      const passo = () => novela.locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs[1].getBoundingClientRect().left - bs[0].getBoundingClientRect().right);
      const juntas = await passo();
      await novela.locator('.prod-bolinhas').hover();
      await p.waitForTimeout(350);
      const afastadas = await passo();
      assert.ok(juntas < 0 && afastadas > 0, `as bolinhas sobrepostas e, no hover, afastadas (${juntas} → ${afastadas})`);
      assert.deepEqual(await textos(novela.locator('.prod-bolinhas .cu-bolinha')), ['DL', 'EP'], 'as iniciais dos dois');
      assert.deepEqual(await textos(cardDe(p, 'Cozinha Nova').locator('.prod-bolinhas .cu-bolinha')), ['DL', 'EP', '+2'], 'com 4 designers, 2 bolinhas e o "+2"');
      // o Entregue numa linha, com a atração embaixo da claquete
      const uma = await cardDe(p, 'Cozinha Nova').evaluate((c) => ({ uma: c.classList.contains('uma'), aoLado: c.querySelector('.prod-bolinhas').getBoundingClientRect().right <= c.querySelector('.prod-uma-texto').getBoundingClientRect().left, atracaoEmbaixo: c.querySelector('.prod-atracao').getBoundingClientRect().top >= c.querySelector('.prod-claquete').getBoundingClientRect().bottom - 1 }));
      assert.ok(uma.uma && uma.aoLado && uma.atracaoEmbaixo, `o Entregue numa linha: as bolinhas ao lado do texto, a atração embaixo (${JSON.stringify(uma)})`);
      // o redator com a folha (sem o lápis)
      const folha = await cardDe(p, 'Festa na Praça').locator('.prod-redator svg path').first().getAttribute('d');
      assert.ok(folha.startsWith('M7 2.5h10'), `o redator com a folha (${folha})`);
      // sem as setas no computador; o "+" em todos os cards da Entrada e de Produzindo que não são da Lia
      assert.equal(await p.locator('.prod-blocos .prod-mudar').count(), 0, 'no computador, sem as setas nem o "Produzir"');
      assert.equal(await cardDe(p, 'Rádio Aberta').locator('.prod-pegar').count(), 0, 'no card da Lia, sem o "+"');
      assert.equal(await cardDe(p, 'Cozinha Nova').locator('.prod-pegar').count(), 0, 'no Entregue, sem o "+"');
      assert.equal(await novela.locator('.prod-pegar').count(), 1, 'em Produzindo, o "+"');
      // as praças recolhidas, do mesmo tamanho, com a sigla em reticências e o nome no title
      const pilha = await p.locator('.prod-pilha > .prod-bloco').evaluateAll((bs) => bs.map((b) => ({ altura: Math.round(b.getBoundingClientRect().height), corte: getComputedStyle(b.querySelector('.prod-sigla')).textOverflow, title: b.querySelector('h2').title })));
      assert.ok(pilha.length >= 2 && new Set(pilha.map((x) => x.altura)).size === 1 && pilha.every((x) => x.corte === 'ellipsis' && x.title), `as recolhidas do mesmo tamanho, a sigla com reticências e o nome no title (${JSON.stringify(pilha)})`);
      await arrumado(p, `computador ${tema}`);
      await novela.locator('.prod-claquete').hover();
      await foto(p, `computador-${tema === 'light' ? 'claro' : 'escuro'}-designer`);
      assert.deepEqual(erros, [], 'sem erros na página');
      await ctx.close();
      // ---------- o editor (a mesma tela, sem o "+" e sem arrastar) ----------
      const editor = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: tema }, '#/designer/producoes', { email: EDU });
      await cardDe(editor.p, 'Novela Sinfonia').waitFor();
      assert.equal(await editor.p.locator('.prod-pegar').count(), 0, 'o editor não tem o "+"');
      await foto(editor.p, `computador-${tema === 'light' ? 'claro' : 'escuro'}-editor`);
      await editor.ctx.close();
      // ---------- o tablet: sem as setas ----------
      const tablet = await abrir(navegador, url, { viewport: { width: 820, height: 1180 }, colorScheme: tema, hasTouch: true });
      await cardDe(tablet.p, 'Novela Sinfonia').waitFor();
      await quieta(tablet.p);
      assert.equal(await tablet.p.locator('.prod-blocos .prod-mudar').count(), 0, 'no tablet, sem as setas');
      await aSecao(tablet.p, `tablet ${tema}`);
      assert.deepEqual(await contrasteDoQuadro(tablet.p), [], `tablet ${tema}: todo texto a 4,5:1 ou mais`);
      await arrumado(tablet.p, `tablet ${tema}`);
      await foto(tablet.p, `tablet-${tema === 'light' ? 'claro' : 'escuro'}-designer`);
      await tablet.ctx.close();
      // ---------- o celular: as setas continuam, e o "+" no tamanho do dedo ----------
      for (const [funcao, email] of [['designer', LIA], ['editor', EDU]]) {
        const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: tema }, '#/designer/producoes', { email });
        await cardDe(cel.p, 'Novela Sinfonia').waitFor();
        await quieta(cel.p);
        if (funcao === 'designer') {
          await aSecao(cel.p, `celular ${tema}`);
          assert.ok((await cardDe(cel.p, 'Novela Sinfonia').locator('.prod-mudar.seta').count()) === 2, 'no celular, as setas em Produzindo');
          const dedo = await cardDe(cel.p, 'Novela Sinfonia').locator('.prod-pegar').evaluate((b) => b.getBoundingClientRect().height);
          assert.ok(dedo >= DEDO, `o "+" no tamanho do dedo (${dedo})`);
          assert.equal(await cardDe(cel.p, 'Viagem Sonora').locator('.prod-mudar').count(), 0, 'na Entrada, o "+" no lugar do "Produzir"');
          assert.deepEqual(await contrasteDoQuadro(cel.p), [], `celular ${tema}: todo texto a 4,5:1 ou mais`);
          await arrumado(cel.p, `celular ${tema}`);
        }
        // a captura começa na Produzindo do G5, com a seção "Em aprovação" em cima
        await coluna(cel.p, 'G5', 'produzindo').locator('h3').evaluate((h) => h.scrollIntoView({ block: 'start' }));
        await foto(cel.p, `celular-${tema === 'light' ? 'claro' : 'escuro'}-${funcao}`);
        await cel.ctx.close();
      }
    }

    // ---------- o "+": pegar e juntar, com desfazer, no Trello de mentira ----------
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } });
    await cardDe(p, 'Festa na Praça').waitFor();
    await abrirAsPracas(p, ['SP', 'G5']);
    let antes = chamadasAoTrello.length;
    await cardDe(p, 'Festa na Praça').getByRole('button', { name: /^Pegar Festa na Praça/ }).click();
    await coluna(p, 'SP', 'produzindo').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
    await p.locator('.desfazer', { hasText: 'Festa na Praça' }).waitFor();
    assert.ok(lia(await doServidor('Festa na Praça')), 'o "+" na Entrada: a Lia é designer');
    assert.equal((await doServidor('Festa na Praça')).etapa, 'produzindo', 'e o card foi para Produzindo');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(2)) && /idMembers/.test(c) && c.startsWith('POST')), `no Trello, a Lia entra no card (${chamadasAoTrello.slice(antes)})`);
    antes = chamadasAoTrello.length;
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await coluna(p, 'SP', 'entrada').locator('.prod-card', { hasText: 'Festa na Praça' }).waitFor();
    await p.waitForFunction(() => !document.querySelector('.prod-card [aria-busy], .prod-pegar:disabled'));
    assert.equal((await doServidor('Festa na Praça')).etapa, 'entrada', 'desfeito, o card volta para a Entrada');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(2)) && c.startsWith('DELETE')), `e a Lia sai do card no Trello (${chamadasAoTrello.slice(antes)})`);
    antes = chamadasAoTrello.length;
    await cardDe(p, 'Novela Sinfonia').getByRole('button', { name: /^Entrar junto em Novela Sinfonia/ }).click();
    await p.locator('.desfazer', { hasText: 'Você entrou em' }).waitFor();
    assert.deepEqual((await doServidor('Novela Sinfonia')).designers, ['Dora Lima', 'Enzo Prado', 'Lia Moraes'], 'o "+" em Produzindo: a Lia entra junto');
    assert.equal(await cardDe(p, 'Novela Sinfonia').locator('.prod-bolinhas .cu-bolinha').count(), 3, 'e a bolinha dela aparece');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(4)) && /idMembers/.test(c) && c.startsWith('POST')), `no Trello, a Lia vira membro do card (${chamadasAoTrello.slice(antes)})`);
    antes = chamadasAoTrello.length;
    await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
    await p.waitForFunction(() => document.querySelectorAll('.prod-card[data-etapa="produzindo"] .prod-bolinhas').length && [...document.querySelectorAll('.prod-card')].find((c) => c.textContent.includes('Novela Sinfonia')).querySelectorAll('.prod-bolinhas .cu-bolinha').length === 2);
    // #411: as bolinhas mudam na hora; o servidor, quando o card deixa de estar a caminho (os 300 ms de antes nem
    // sempre bastavam com a máquina carregada)
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.deepEqual((await doServidor('Novela Sinfonia')).designers, ['Dora Lima', 'Enzo Prado'], 'desfeito, a Lia sai');
    assert.ok(chamadasAoTrello.slice(antes).some((c) => c.includes(card(4)) && c.startsWith('DELETE')), `e sai do card no Trello (${chamadasAoTrello.slice(antes)})`);

    // ---------- soltar na seção "Em aprovação": o card vai para Produzindo, sem mudar o status ----------
    await arrastar(p, cardDe(p, 'Viagem Sonora'), coluna(p, 'G5', 'produzindo').locator('.prod-secao'));
    await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Viagem Sonora' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    const viagemNoServidor = await doServidor('Viagem Sonora');
    assert.ok(viagemNoServidor.etapa === 'produzindo' && !(viagemNoServidor.etiquetas ?? []).some((e) => /aprova/i.test(e.nome)), `soltar na seção não põe o card em aprovação (${JSON.stringify(viagemNoServidor.etiquetas)})`);
    assert.equal(await coluna(p, 'G5', 'produzindo').locator('.prod-card', { hasText: 'Show Final' }).count(), 1, 'a seção continua com o card que já estava');
    await p.locator('.desfazer', { hasText: 'Viagem Sonora' }).getByRole('button', { name: 'Desfazer' }).click();
    await coluna(p, 'G5', 'entrada').locator('.prod-card', { hasText: 'Viagem Sonora' }).waitFor();
    await p.waitForFunction((s) => !document.querySelector(s), INDO);

    // ---------- ← e → com o card em foco: muda de coluna, com o foco acompanhando ----------
    const viagem = cardDe(p, 'Viagem Sonora');
    await viagem.focus();
    const emFoco = () => p.evaluate(() => { const c = document.activeElement.closest('.prod-card'); return c && `${c.closest('.prod-coluna').dataset.coluna}:${c.querySelector('.prod-claquete').textContent.slice(0, 13)}`; });
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.activeElement?.closest?.('.prod-card') && document.activeElement.closest('.prod-coluna')?.dataset.coluna === 'produzindo');
    assert.equal(await emFoco(), 'produzindo:Viagem Sonora', '→ leva para Produzindo, com o foco');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    await p.keyboard.press('ArrowRight');
    await p.waitForFunction(() => document.activeElement?.closest?.('.prod-card') && document.activeElement.closest('.prod-coluna')?.dataset.coluna === 'entregue');
    assert.equal(await emFoco(), 'entregue:Viagem Sonora', '→ de novo, para Entregue');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    await p.keyboard.press('ArrowLeft');
    await p.waitForFunction(() => document.activeElement?.closest?.('.prod-card') && document.activeElement.closest('.prod-coluna')?.dataset.coluna === 'entrada');
    assert.equal(await emFoco(), 'entrada:Viagem Sonora', '← do Entregue volta para a Entrada');
    await p.waitForFunction((s) => !document.querySelector(s), INDO);
    assert.equal((await doServidor('Viagem Sonora')).etapa, 'entrada', 'no servidor também');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    console.log('ok: a C3 (#402): as colunas proporcionais e tingidas, o contraste, o card maior, as artes com limite, as bolinhas, o "+" (pegar e juntar, com desfazer, no Trello), sem as setas no computador e no tablet, ← e →, as recolhidas do mesmo tamanho');
  } finally {
    // o palco volta como estava
    db.prepare("DELETE FROM producoes WHERE id LIKE 'c3-%'").run();
    const voltar = db.prepare('UPDATE producoes SET etapa = ?, designers = ?, artes = ?, artes_marcadas = ?, etiquetas_trello = ?, artes_novas = ?, artes_apagadas = ?, artes_renomeadas = ?, entrega_em = ?, arquivada = ? WHERE id = ?');
    for (const l of guardadas) voltar.run(l.etapa, l.designers, l.artes, l.artes_marcadas, l.etiquetas_trello, l.artes_novas, l.artes_apagadas, l.artes_renomeadas, l.entrega_em, l.arquivada, l.id);
  }
}

/**
 * #412, as praças todas abertas e as colunas que expandem e contraem: no computador, sem o limite de 3 (abrir mais uma
 * não fecha nenhuma), lado a lado com a área rolando para o lado e a barra fora dos cantos arredondados dos blocos. Cada
 * coluna tem o botão no canto do topo (só o ícone, com o nome no title e no aria-label) que a alterna entre grande e
 * compacta, em todas as praças de uma vez, lembrado depois de recarregar (a preferência `producoes.compactas`); na
 * primeira vez, a Entregue compacta. O card compacto: o título numa linha (cortado no fim), a atração embaixo e as
 * bolinhas, sem a lista das artes e sem o redator. O título no Entregue nunca passa de uma linha, também com a coluna
 * grande. O celular continua como está: até 3 praças abertas, sem o botão, o Entregue de uma linha.
 */
async function asColunasDo412(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_412 || '';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome) => PASTA && (await quieta(p), await p.waitForTimeout(300), await p.screenshot({ path: join(PASTA, `${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  // o palco: Produções fictícias no RJ e no INTER (as praças sem nenhuma não abrem), e no Entregue do G5 uma claquete
  // longa, que antes quebrava em várias linhas
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c412-rj', `RIO Manhã ${dm(3)}`, 'RJ', 'entrada', '[]', '["HOJE"]', 'Manhã no Rio', ha(1), null, agoraIso, agoraIso);
  inserir.run('c412-rj2', `RIO Tarde ${dm(2)}`, 'RJ', 'produzindo', '["Dora Lima"]', '["HOJE","AMANHÃ"]', 'Tarde no Rio', ha(2), null, agoraIso, agoraIso);
  inserir.run('c412-inter', `INTER Jogo ${dm(4)}`, 'INTER', 'entrada', '[]', '["HOJE"]', 'Jogo Internacional', ha(1), null, agoraIso, agoraIso);
  inserir.run('c412-g5', `Viagem Curta ${dm(3)}`, 'G5', 'entrada', '[]', '["HOJE"]', 'Viagem Curta', ha(0), null, agoraIso, agoraIso);
  // #419: um VT (o filme vem do palco de sempre): os Filmes e os VTs abrem junto com as praças
  inserir.run('c412-vt', `VT Chamada ${dm(5)}`, 'G5', 'entrada', '[]', '["HOJE"]', null, ha(1), null, agoraIso, agoraIso);
  inserir.run('c412-longa', `PRAIA LONGA(CURTA)19/1 / 2 (DP) ESPECIAL DE VERÃO`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Praia Longa', ha(3), ha(0), agoraIso, agoraIso);
  const preferir = (corpo, email = LIA) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  assert.equal((await preferir(limpo)).status, 200, 'as preferências limpas');
  const abertas = (p) => p.locator('.prod-blocos > .prod-bloco').evaluateAll((bs) => bs.map((b) => b.dataset.praca));
  const compactasNaTela = (p) => p.locator('.prod-bloco:not(.recolhido) .prod-coluna:not(.fina)').evaluateAll((cs) => [...new Set(cs.filter((c) => c.classList.contains('compacta')).map((c) => c.dataset.coluna))]);
  try {
    if (process.env.ANTES) {
      // o código de antes: só as capturas, no escuro, com o que abre sozinho
      const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await foto(p, 'computador-escuro-antes');
      await p.locator('.prod-blocos').evaluate((a) => a.scrollTo({ left: a.scrollWidth }));
      await foto(p, 'computador-escuro-antes-rolado');
      await ctx.close();
      return;
    }
    // a primeira vez (sem a preferência): a Entregue compacta, a Entrada e a Produzindo grandes (#440: a Entrada no
    // médio, a Produzindo no completo e a Entregue no compacto)
    const eu = await (await fetch(`${api}/eu`, { headers: { 'cf-access-authenticated-user-email': LIA } })).json();
    assert.ok(!('producoes.compactas' in (eu.preferencias ?? {})) && !('producoes.tamanhos' in (eu.preferencias ?? {})), 'a Lia ainda não escolheu os tamanhos');
    for (const tema of ['light', 'dark']) {
      const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: tema, deviceScaleFactor: 1 });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await quieta(p);
      // todas as praças com Produção abertas, lado a lado, com a área rolando para o lado; #419: os Filmes e os VTs
      // junto com elas, na ordem da Configuração (sem esperar sobrar lugar), e nenhum na pilha
      const lado = await abertas(p);
      assert.deepEqual(lado, ['G5', 'FILMES', 'VTS', 'RJ', 'SP', 'INTER'], `${tema}: todas as praças com Produção abertas, os Filmes e os VTs com elas (${lado})`);
      assert.equal(await p.locator('.prod-pilha > .prod-bloco').count(), 0, `${tema}: nada na pilha`);
      // e continuam recolhíveis como qualquer bloco: o recolher manda para a pilha, e o clique nela abre de novo
      if (tema === 'dark') {
        await p.getByRole('button', { name: 'Recolher o bloco VTs' }).click();
        await p.locator('.prod-pilha > .prod-bloco[data-praca="VTS"]').waitFor();
        assert.ok(!(await abertas(p)).includes('VTS'), 'os VTs recolhidos saem das abertas');
        await p.locator('.prod-pilha > .prod-bloco[data-praca="VTS"]').click();
        await p.locator('.prod-blocos > .prod-bloco[data-praca="VTS"]').waitFor();
        await preferir(limpo);
        await p.reload();
        await cardDe(p, 'Novela Sinfonia').waitFor();
        await quieta(p);
      }
      const area = await p.locator('.prod-blocos').evaluate((a) => {
        const r = a.getBoundingClientRect();
        const barra = a.offsetHeight - a.clientHeight;
        const fundoDosBlocos = Math.max(...[...a.querySelectorAll(':scope > .prod-bloco')].map((b) => b.getBoundingClientRect().bottom));
        return { rola: a.scrollWidth > a.clientWidth + 1, foraDosCantos: fundoDosBlocos <= r.bottom - barra + 0.5, barra };
      });
      assert.ok(area.rola && area.foraDosCantos, `${tema}: a área rola para o lado, e a barra fica embaixo dos blocos, fora dos cantos (${JSON.stringify(area)})`);
      await semRolagemDeLado(p, `computador ${tema}`);
      // na primeira vez, a Entregue compacta em todas as praças
      assert.deepEqual(await compactasNaTela(p), ['entregue'], `${tema}: na primeira vez, só a Entregue compacta`);
      // o botão no canto direito do topo de cada coluna: só o ícone, com o nome no title e no aria-label (#440: o
      // tamanho de agora e o próximo)
      const botoes = await p.locator('.prod-bloco[data-praca="G5"] .prod-tamanho').evaluateAll((bs) => bs.map((b) => ({ nome: b.getAttribute('aria-label'), title: b.title, texto: b.textContent.trim(), aDireita: b.getBoundingClientRect().right >= b.closest('h3').getBoundingClientRect().right - 12 })));
      assert.deepEqual(botoes.map((b) => b.nome), ['Cards da Entrada: médio. Passar para completo', 'Cards da Produzindo: completo. Passar para compacto', 'Cards da Entregue: compacto. Passar para médio'], `${tema}: o botão em cada coluna (${JSON.stringify(botoes)})`);
      assert.ok(botoes.every((b) => b.title === b.nome && !b.texto && b.aDireita), `${tema}: só o ícone, no canto direito, com o nome no title (${JSON.stringify(botoes)})`);
      // a compacta é mais estreita que a grande
      const l = await p.locator('.prod-bloco[data-praca="G5"] .prod-coluna').evaluateAll((cs) => Object.fromEntries(cs.map((c) => [c.dataset.coluna, c.getBoundingClientRect().width])));
      assert.ok(l.entregue >= 169 && l.entregue < l.entrada - 20, `${tema}: a Entregue compacta mais estreita, sem passar do mínimo dela (${JSON.stringify(l)})`);
      // o título no Entregue numa linha, cortado no fim, com o inteiro no title
      const longa = cardDe(p, 'PRAIA LONGA');
      const titulo = await longa.locator('.prod-claquete').evaluate((e) => ({ linhas: Math.round(e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).lineHeight)), corta: e.scrollWidth > e.clientWidth, fim: getComputedStyle(e).textOverflow, title: e.title }));
      assert.ok(titulo.linhas === 1 && titulo.corta && titulo.fim === 'ellipsis' && titulo.title.startsWith('PRAIA LONGA'), `${tema}: o título no Entregue numa linha, com reticências (${JSON.stringify(titulo)})`);
      await foto(p, `computador-${tema === 'light' ? 'claro' : 'escuro'}-depois`);
      if (tema === 'dark') {
        await p.locator('.prod-blocos').evaluate((a) => a.scrollTo({ left: a.scrollWidth }));
        await p.waitForTimeout(200);
        await foto(p, 'computador-escuro-depois-rolado');
        await p.locator('.prod-blocos').evaluate((a) => a.scrollTo({ left: 0 }));
      }
      assert.deepEqual(erros, [], 'sem erros na página');
      await ctx.close();
    }

    // ---------- expandir e contrair: em todas as praças de uma vez, lembrado depois de recarregar ----------
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    // sem o limite de 3: recolher o RJ e abrir de novo não fecha nenhuma
    const antes = await abertas(p);
    assert.ok(antes.length > 3, `mais de 3 abertas no computador (${antes})`);
    await p.locator('.prod-bloco[data-praca="RJ"] .prod-recolher').click();
    await p.locator('.prod-bloco.recolhido[data-praca="RJ"]').waitFor();
    await abrirAsPracas(p, ['RJ']);
    await quieta(p);
    assert.deepEqual([...(await abertas(p))].sort(), [...antes].sort(), 'abrir mais uma não fecha nenhuma');
    // contrair a Entrada (no G5): vale em todas as praças (#440: o botão gira, do médio ao completo e ao compacto)
    await p.locator('.prod-bloco[data-praca="G5"]').getByRole('button', { name: 'Cards da Entrada: médio. Passar para completo' }).click();
    await p.locator('.prod-bloco[data-praca="G5"]').getByRole('button', { name: 'Cards da Entrada: completo. Passar para compacto' }).click();
    await quieta(p);
    assert.deepEqual(await compactasNaTela(p), ['entrada', 'entregue'], 'a Entrada compacta em todas as praças');
    assert.equal(await p.locator('.prod-bloco[data-praca="SP"]').getByRole('button', { name: 'Cards da Entrada: compacto. Passar para médio' }).count(), 1, 'o botão da outra praça diz o tamanho novo');
    // o card compacto: o título numa linha, a atração embaixo e as bolinhas (com o "+"), sem as artes e sem o redator
    const festa = cardDe(p, 'Festa na Praça');
    const compacto = await festa.evaluate((c) => ({ uma: c.classList.contains('uma'), linhas: Math.round(c.querySelector('.prod-claquete').getBoundingClientRect().height / parseFloat(getComputedStyle(c.querySelector('.prod-claquete')).lineHeight)), atracaoEmbaixo: c.querySelector('.prod-atracao').getBoundingClientRect().top >= c.querySelector('.prod-claquete').getBoundingClientRect().bottom - 1, gente: !!c.querySelector('.prod-gente'), artes: !!c.querySelector('.prod-lista-artes, .prod-artes'), redator: !!c.querySelector('.prod-redator') }));
    assert.ok(compacto.uma && compacto.linhas === 1 && compacto.atracaoEmbaixo && compacto.gente && !compacto.artes && !compacto.redator, `o card compacto: o título numa linha, a atração e as bolinhas (${JSON.stringify(compacto)})`);
    // expandir a Entregue (#440: o médio): o card inteiro, com o título ainda numa linha
    await p.locator('.prod-bloco[data-praca="G5"]').getByRole('button', { name: 'Cards da Entregue: compacto. Passar para médio' }).click();
    await quieta(p);
    assert.deepEqual(await compactasNaTela(p), ['entrada'], 'a Entregue grande em todas as praças');
    const grande = await cardDe(p, 'PRAIA LONGA').evaluate((c) => ({ uma: c.classList.contains('uma'), linhas: Math.round(c.querySelector('.prod-claquete').getBoundingClientRect().height / parseFloat(getComputedStyle(c.querySelector('.prod-claquete')).lineHeight)) }));
    assert.ok(!grande.uma && grande.linhas === 1, `na Entregue grande, o card inteiro e o título numa linha (${JSON.stringify(grande)})`);
    await foto(p, 'computador-escuro-entrada-compacta-entregue-grande');
    // nada vaza, nada de unha
    const vaza = await p.locator('.prod-card').evaluateAll((cs) => cs.flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.right > r.right + 1 || x.left < r.left - 1) && !e.parentElement.closest('.numa-linha'); }).map((e) => `${c.dataset.producao}: ${e.className}`); }));
    assert.deepEqual(vaza, [], 'nada vaza do card');
    const unhas = await p.locator('.prod-blocos').evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
    assert.deepEqual(unhas, [], 'nada de unha');
    // lembrado: no servidor e depois de recarregar
    await p.waitForFunction(async () => JSON.stringify((await (await fetch('/api/eu')).json()).preferencias?.['producoes.tamanhos']) === JSON.stringify({ entrada: 'compacto', produzindo: 'completo', entregue: 'medio' }));
    await p.reload();
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    assert.deepEqual(await compactasNaTela(p), ['entrada'], 'depois de recarregar, como a pessoa deixou');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    // a outra pessoa, sem escolha: a Entregue compacta
    const outra = await abrir(navegador, url, { viewport: { width: COMPUTADOR, height: 1000 } }, '#/designer/producoes', { email: CHEFE });
    await cardDe(outra.p, 'Novela Sinfonia').waitFor();
    assert.deepEqual(await compactasNaTela(outra.p), ['entregue'], 'a outra pessoa, como começa');
    await outra.ctx.close();

    // ---------- o celular continua como está ----------
    const cel = await abrir(navegador, url, { ...devices['iPhone 13'], colorScheme: 'dark' });
    await cardDe(cel.p, 'Novela Sinfonia').waitFor();
    await quieta(cel.p);
    assert.ok((await abertas(cel.p)).length <= 3, `no celular, até 3 abertas (${await abertas(cel.p)})`);
    assert.equal(await cel.p.locator('.prod-tamanho').count(), 0, 'no celular, sem o botão');
    assert.equal(await cel.p.locator('.prod-coluna[data-coluna="entrada"] .prod-card.uma').count(), 0, 'no celular, a Entrada com o card de sempre (a escolha do computador não vale)');
    assert.ok((await cel.p.locator('.prod-coluna[data-coluna="entregue"] .prod-card').count()) === (await cel.p.locator('.prod-coluna[data-coluna="entregue"] .prod-card.uma').count()), 'no celular, o Entregue de uma linha');
    await semRolagemDeLado(cel.p, 'celular');
    await cel.ctx.close();
    console.log('ok: #412: todas as praças abertas no computador, com a área rolando para o lado; as colunas grandes e compactas em todas as praças, lembradas; o título do Entregue numa linha; o celular como antes');
  } finally {
    db.prepare("DELETE FROM producoes WHERE id LIKE 'c412-%'").run();
    await preferir({ ...limpo, 'producoes.tamanhos': { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' } });
  }
}


/** #454: cada coluna tem uma largura fixa pelo tamanho dos cards; a praça é a soma das colunas; sem esticar; trocar o
    tamanho mexe só na praça dela. Medições (e as capturas, em CAPTURAS_454). */
async function aLarguraFixaDoTamanhoDo454(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_454 || '';
  const ROTULO = process.env.ROTULO_454 || 'depois';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const preferir = (t) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico', 'producoes.tamanhos': t }) });
  const medidas = (p) => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.prod-bloco:not(.recolhido)')].map((b) => [b.dataset.praca, { bloco: Math.round(b.getBoundingClientRect().width * 10) / 10, esq: Math.round(b.getBoundingClientRect().left * 10) / 10, colunas: Object.fromEntries([...b.querySelectorAll('.prod-coluna')].map((c) => [c.dataset.coluna + (c.classList.contains('fina') ? '(fina)' : '') + ':' + c.dataset.tamanho, Math.round(c.getBoundingClientRect().width * 10) / 10])) }])));
  // a troca da Produzindo da G5 (completo para médio), em quadros, com as outras praças à vista (as animações pausadas e andadas)
  const trocaEmQuadros = async (p) => {
    await p.locator('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="produzindo"] .prod-tamanho').click();
    await p.evaluate(() => document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => a.pause()));
    for (const t of [0, 60, 120, 240]) {
      await p.evaluate((t) => { document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => { a.currentTime = t; }); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); }, t);
      if (PASTA) await p.screenshot({ path: join(PASTA, `${ROTULO}-troca-${String(t).padStart(3, '0')}.png`) });
    }
    await p.evaluate(() => document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => a.finish()));
  };
  const COMPACTO = 170, MEDIO = 260, COMPLETO = 340, FINA = 34, POR_DENTRO = 22;
  const lar = { compacto: COMPACTO, medio: MEDIO, completo: COMPLETO };
  let g5Larg1440 = 0;
  const INICIO = { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' };
  // o palco: a Entrada da G5 com um card (abre na largura do tamanho dela); as outras praças como estão
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const agoraIso = new Date().toISOString();
  inserir.run('c454-entrada', `Viagem Sonora ${dm(2)}`, 'G5', 'entrada', '[]', '["HOJE 23H"]', 'Domingo de Festa', ha(0), null, null, agoraIso, agoraIso);
  const pesos = (m) => Object.fromEntries(Object.entries(m).map(([praca, b]) => [praca, JSON.stringify(Object.entries(b.colunas).map(([n, w]) => [n.split(':')[0], w])) + `|${b.bloco}`]));
  for (const [largura, rot] of [[1440, '1440'], [1920, '1920']]) {
    await preferir(INICIO);
    // TEMA_454=dark para as capturas no escuro
    const { ctx, p } = await abrir(navegador, url, { viewport: { width: largura, height: 900 }, colorScheme: process.env.TEMA_454 || 'light' });
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    const m = await medidas(p);
    console.log('MEDIDAS454', rot, JSON.stringify(m));
    if (PASTA) await p.screenshot({ path: join(PASTA, `${ROTULO}-${rot}.png`) });
    if (ROTULO !== 'depois') { if (largura === 1440) await trocaEmQuadros(p); await ctx.close(); continue; }
    // as larguras fixas pelo tamanho: a Produzindo no completo, a Entregue no compacto, a Entrada no médio (a G5 abre a Entrada que ganhou card)
    const g5 = m.G5.colunas;
    assert.equal(g5['entrada:medio'], MEDIO, `${rot}: a Entrada com card abre na largura do médio (${JSON.stringify(g5)})`);
    assert.equal(g5['produzindo:completo'], COMPLETO, `${rot}: a Produzindo no completo`);
    assert.equal(g5['entregue:compacto'], COMPACTO, `${rot}: a Entregue no compacto`);
    for (const [praca, b] of Object.entries(m)) {
      const soma = Object.values(b.colunas).reduce((t, w) => t + w, 0);
      assert.ok(Math.abs(b.bloco - (soma + POR_DENTRO)) <= 1, `${rot}: a praça ${praca} tem a largura da soma das colunas (${b.bloco} x ${soma + POR_DENTRO})`);
      for (const [n, w] of Object.entries(b.colunas)) assert.equal(w, n.includes('(fina)') ? FINA : lar[n.split(':')[1]], `${rot}: ${praca} ${n}`);
    }
    // a G5 tem a mesma largura nas duas telas: nada estica
    if (largura === 1440) { assert.ok(await p.evaluate(() => { const a = document.querySelector('.prod-blocos'); return a.scrollWidth > a.clientWidth; }), '1440: as praças não cabem e a área rola para o lado'); g5Larg1440 = m.G5.bloco; }
    else {
      assert.equal(m.G5.bloco, g5Larg1440, '1920: a G5 não esticou');
      // a sobra: na rodada inteira, os passos de antes deixam mais praças abertas do que cabem em 1920; a janela cresce até
      // caberem todas com folga, e as praças ficam com as mesmas larguras, a sobra à direita, sem rolar
      const precisa = await p.evaluate(() => document.querySelector('.prod-blocos').scrollWidth);
      if (precisa + 200 > largura) {
        await p.setViewportSize({ width: precisa + 300, height: 900 });
        await quieta(p);
      }
      const larga = await medidas(p);
      assert.deepEqual(pesos(larga), pesos(m), '1920 e mais: as praças não esticam com a janela');
      const sobra = await p.evaluate(() => { const a = document.querySelector('.prod-blocos'); const ultimo = [...a.querySelectorAll('.prod-bloco')].pop().getBoundingClientRect(); return { direita: Math.round(innerWidth - ultimo.right), rola: a.scrollWidth > a.clientWidth + 1 }; });
      assert.ok(sobra.direita > 40 && !sobra.rola, `1920: a sobra fica à direita, sem esticar nem rolar (${JSON.stringify(sobra)})`);
    }
    // trocar o tamanho de uma coluna da G5 mexe só nela e na praça dela: as outras praças ficam com as mesmas colunas e largura
    const antes = await medidas(p);
    const bloco = p.locator('.prod-bloco[data-praca="G5"]');
    await bloco.locator('.prod-coluna[data-coluna="produzindo"] .prod-tamanho').click(); // completo -> compacto
    await quieta(p);
    await p.waitForTimeout(500);
    const depois = await medidas(p);
    assert.equal(depois.G5.colunas['produzindo:compacto'], COMPACTO, `${rot}: a Produzindo da G5 no compacto`);
    assert.equal(depois.G5.bloco, antes.G5.bloco - (COMPLETO - COMPACTO), `${rot}: a G5 encolheu só o que a coluna encolheu`);
    for (const praca of Object.keys(antes).filter((x) => x !== 'G5')) assert.equal(pesos(depois)[praca], pesos(antes)[praca], `${rot}: a praça ${praca} não mudou de colunas nem de largura`);
    await bloco.locator('.prod-coluna[data-coluna="produzindo"] .prod-tamanho').click();
    await bloco.locator('.prod-coluna[data-coluna="produzindo"] .prod-tamanho').click(); // volta ao completo
    await quieta(p);
    if (PASTA && largura === 1440) { await preferir(INICIO); await p.reload(); await cardDe(p, 'Novela Sinfonia').waitFor(); await quieta(p); await trocaEmQuadros(p); }
    await ctx.close();
  }
  await preferir(INICIO);
  console.log('ok: #454 larguras fixas');
}

/** #452: a troca de tamanho dos cards de uma coluna, medida quadro a quadro: a largura das colunas, o card que estava à
    vista e a rolagem. Com CAPTURAS_452, também os quadros em PNG (as animações pausadas e andadas à mão). */
async function aTrocaDeTamanhoDo452(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_452 || '';
  const ROTULO = process.env.ROTULO_452 || 'depois';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const agoraIso = new Date().toISOString();
  const emDias = (n) => new Date(Date.now() + n * DIA).toISOString();
  const ins = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, prioridade, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  for (let i = 0; i < 24; i++) {
    ins.run(`c452-p${i}`, `Encontro Praças ${dm(4 + (i % 3))} (${i})`, 'G5', 'produzindo', i % 2 ? '["Dora Lima","Enzo Prado"]' : '["Dora Lima"]', '["HOJE","AMANHÃ","DOMINGO"]', 'Domingo de Festa', i % 3 === 0 ? 'ALTA' : null, ha(0), null, emDias(3 + (i % 4)), agoraIso, agoraIso);
    ins.run(`c452-e${i}`, `Encontro Praças ${dm(-1 - (i % 3))} (${i})`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Domingo de Festa', null, ha(2), ha(0), null, agoraIso, agoraIso);
    if (i < 10) ins.run(`c452-n${i}`, `Viagem Sonora ${dm(2 + i)} (${i})`, 'G5', 'entrada', '[]', '["HOJE 23H"]', 'Domingo de Festa', null, ha(0), null, null, agoraIso, agoraIso);
  }
  const base = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  const preferir = (t) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify({ ...base, 'producoes.tamanhos': t }) });
  await preferir({ entrada: 'medio', produzindo: 'completo', entregue: 'medio' });
  const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await cardDe(p, 'Novela Sinfonia').waitFor();
  await quieta(p);
  const bloco = p.locator('.prod-bloco[data-praca="G5"]');
  const cdp = await ctx.newCDPSession(p);
  await cdp.send('Animation.enable');
  // rola a praça até o meio e anota o card que está à vista no alto da coluna Entregue
  await bloco.locator('.prod-colunas, .prod-coluna .prod-cards').evaluateAll((ls) => ls.forEach((l) => { if (getComputedStyle(l).overflowY === 'auto') l.scrollTop = 700; }));
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    window.__q = [];
    const b = document.querySelector('.prod-bloco[data-praca="G5"]');
    const ancora = (k) => { const h = b.querySelector(`.prod-coluna[data-coluna="${k}"] h3`).getBoundingClientRect().bottom; return [...b.querySelectorAll(`.prod-coluna[data-coluna="${k}"] .prod-card`)].find((c) => c.getBoundingClientRect().bottom > h + 4); };
    window.__ancora = { entrada: ancora('entrada')?.dataset.producao, entregue: ancora('entregue')?.dataset.producao };
    window.__grava = (ms) => new Promise((ok) => {
      const t0 = performance.now();
      const quadro = () => {
        const t = performance.now() - t0;
        const col = (k) => b.querySelector(`.prod-coluna[data-coluna="${k}"]`).getBoundingClientRect().width;
        const top = (id) => document.querySelector(`.prod-card[data-producao="${id}"]`)?.getBoundingClientRect().top ?? null;
        const alt = (id) => document.querySelector(`.prod-card[data-producao="${id}"]`)?.getBoundingClientRect().height ?? null;
        const rolas = [...b.querySelectorAll('.prod-colunas, .prod-coluna .prod-cards')].filter((l) => getComputedStyle(l).overflowY === 'auto').map((l) => l.scrollTop);
        window.__q.push({ t: Math.round(t), larg: [col('entrada'), col('produzindo'), col('entregue')].map(Math.round), topoEntrada: top(window.__ancora.entrada), altEntrada: alt(window.__ancora.entrada), topoEntregue: top(window.__ancora.entregue), altEntregue: alt(window.__ancora.entregue), rolas, min: getComputedStyle(b.querySelector('.prod-colunas')).minWidth });
        if (t < ms) requestAnimationFrame(quadro); else ok();
      };
      requestAnimationFrame(quadro);
    });
  });
  // a troca andada à mão: as animações pausadas e levadas de 20 em 20 ms (o quadro de verdade é lento aqui). Mede o card à
  // vista da coluna que mudou (a âncora) e o de baixo dele (o vizinho), as larguras e a rolagem, antes do clique e a cada passo
  const medir = (k) => p.evaluate((k) => {
    const b = document.querySelector('.prod-bloco[data-praca="G5"]');
    const col = (c) => Math.round(b.querySelector(`.prod-coluna[data-coluna="${c}"]`).getBoundingClientRect().width * 10) / 10;
    const ancora = document.querySelector(`.prod-card[data-producao="${window.__ancora[k]}"]`);
    const viz = ancora?.closest('li')?.nextElementSibling?.querySelector('.prod-card') ?? ancora?.closest('.vaga-y')?.nextElementSibling?.querySelector('.prod-card');
    const rolas = [...b.querySelectorAll('.prod-colunas, .prod-coluna .prod-cards')].filter((l) => getComputedStyle(l).overflowY === 'auto');
    return { larg: [col('entrada'), col('produzindo'), col('entregue')], ancora: ancora?.getBoundingClientRect().top ?? null, vizinho: viz?.getBoundingClientRect().top ?? null, altAncora: ancora?.getBoundingClientRect().height ?? null, rolagem: rolas.map((l) => Math.round(l.scrollTop)), min: getComputedStyle(b.querySelector('.prod-colunas')).minWidth };
  }, k);
  const trocar = async (k) => {
    await p.evaluate((k) => {
      const b = document.querySelector('.prod-bloco[data-praca="G5"]');
      const h = b.querySelector(`.prod-coluna[data-coluna="${k}"] h3`).getBoundingClientRect().bottom;
      window.__ancora[k] = [...b.querySelectorAll(`.prod-coluna[data-coluna="${k}"] .prod-card`)].find((c) => c.getBoundingClientRect().bottom > h + 4)?.dataset.producao;
    }, k);
    const antes = await medir(k);
    const tamanhoAntes = await bloco.locator(`.prod-coluna[data-coluna="${k}"]`).getAttribute('data-tamanho');
    // #454: o relógio das animações parado antes do clique (a máquina lenta não deixa a troca andar sozinha até a pausa)
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0 });
    await bloco.locator(`.prod-coluna[data-coluna="${k}"] .prod-tamanho`).click();
    await p.waitForFunction(([k, t]) => document.querySelector(`.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="${k}"]`).dataset.tamanho !== t, [k, tamanhoAntes]);
    const passos = await p.evaluate(async () => {
      const anims = document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime));
      anims.forEach((a) => a.pause());
      window.__n = anims.length;
      if (window.DEBUG) console.log('x');
      return anims.length;
    });
    if (process.env.DEBUG_452) console.log('DBG', JSON.stringify(await p.evaluate(() => { const c = document.querySelector('.prod-bloco[data-praca="G5"] .prod-colunas'); return { tp: getComputedStyle(c).transitionProperty, troca: document.querySelector('.prod-blocos').hasAttribute('data-troca'), tipos: [...new Set(document.getAnimations().map((a) => a.constructor.name + ':' + (a.transitionProperty ?? '')))] }; })));
    const q = [];
    for (let t = 0; t <= 260; t += 20) {
      await p.evaluate((t) => { document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => { a.currentTime = t; }); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); }, t);
      q.push({ t, ...(await medir(k)) });
      if (PASTA && ROTULO_QUADROS.includes(`${k}`)) await bloco.screenshot({ path: join(PASTA, `${ROTULO}-${k}-${String(t).padStart(3, '0')}.png`) });
    }
    await p.evaluate(() => { document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime)).forEach((a) => a.finish()); return new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); });
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
    return { antes, q, animacoes: passos };
  };
  const resumo = (nome, { antes, q, animacoes }) => {
    const todos = [antes, ...q];
    const salto = (f) => Math.round(Math.max(...todos.slice(1).map((x, i) => Math.abs((f(x) ?? 0) - (f(todos[i]) ?? 0)))));
    const r = { nome, animacoes, saltoAncora: salto((x) => x.ancora), saltoVizinho: salto((x) => x.vizinho), saltoRolagem: salto((x) => x.rolagem[0]), saltoLarguraEntrada: salto((x) => x.larg[0]), saltoLarguraEntregue: salto((x) => x.larg[2]), saltoMin: salto((x) => parseFloat(x.min) || 0), saltoDoClique: Math.round(Math.abs((q[0].ancora ?? 0) - (antes.ancora ?? 0))), larguraAntes: antes.larg, larguraDepois: q[q.length - 1].larg };
    console.log('TROCA452', JSON.stringify(r)); if (process.env.DEBUG_452) console.log('PASSOS', JSON.stringify(todos.map((x) => [x.min, x.larg[0], Math.round(x.ancora), Math.round(x.vizinho)])));
    return r;
  };
  const rs = [];
  const ROTULO_QUADROS = process.env.QUADROS_452 || '';
  rs.push(resumo('entrada medio->completo', await trocar('entrada')));
  rs.push(resumo('entrada completo->compacto', await trocar('entrada')));
  rs.push(resumo('entregue medio->completo', await trocar('entregue')));
  rs.push(resumo('entregue completo->compacto', await trocar('entregue')));
  // o que se mede: a rolagem presa ao card à vista, as larguras e o mínimo deslizando, os cards sem salto de uma vez
  for (const r of rs) {
    assert.ok(r.saltoDoClique <= 2 && r.saltoAncora <= 2, `${r.nome}: o card à vista não se mexe na tela (${JSON.stringify(r)})`);
    assert.ok(r.saltoVizinho <= 40, `${r.nome}: o card de baixo desliza, sem salto (${r.saltoVizinho}px num quadro)`);
    assert.ok(r.saltoMin < 90, `${r.nome}: o mínimo do bloco desliza (${r.saltoMin}px num quadro)`);
  }
  // a mesma duração para as larguras e para os cards (uma só: a do deslize)
  const duracoes = await p.evaluate(async () => {
    document.querySelector('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="entrada"] .prod-tamanho').click();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    return [...new Set(document.getAnimations().filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime) && (a.transitionProperty === 'grid-template-columns' || a.transitionProperty === 'min-width' || (a.effect.target?.classList?.contains('prod-card') && !a.transitionProperty))).map((a) => Math.round(a.effect.getComputedTiming().duration)))];
  });
  assert.deepEqual(duracoes, [240], 'as larguras, o mínimo e os cards trocam na mesma duração');
  // movimento reduzido: troca direta (nenhum deslize dos cards, a largura sem transição)
  const reduz = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await cardDe(reduz.p, 'Novela Sinfonia').waitFor();
  await quieta(reduz.p);
  const direta = await reduz.p.evaluate(async () => {
    document.querySelector('.prod-bloco[data-praca="G5"] .prod-coluna[data-coluna="entrada"] .prod-tamanho').click();
    await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
    const transicoes = document.getAnimations().filter((a) => a.transitionProperty === 'grid-template-columns' || a.transitionProperty === 'min-width');
    return { cards: document.querySelectorAll('.prod-card.deslizando').length, troca: document.querySelector('.prod-blocos').hasAttribute('data-troca'), transicoes: transicoes.length, alvos: transicoes.map((a) => `${a.transitionProperty} ${a.effect.target.className}`) };
  });
  assert.deepEqual(direta, { cards: 0, troca: false, transicoes: 0, alvos: [] }, 'com o movimento reduzido, a troca é direta');
  await reduz.ctx.close();
  if (process.env.SAIDA_452) writeFileSync(process.env.SAIDA_452, JSON.stringify(rs, null, 1));
  await ctx.close();
  await preferir({ entrada: 'medio', produzindo: 'completo', entregue: 'compacto' });
  console.log('ok: #452 medição');
}

/** #450: a largura de cada coluna segue o tamanho dos cards dela, em qualquer coluna; no celular, sem rolar para o lado. */
async function aLarguraDoTamanhoDo450(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_450 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome, alvo) => PASTA && (await quieta(p), await p.waitForTimeout(400), await (alvo ?? p).screenshot({ path: join(PASTA, `${ANTES ? 'antes' : 'depois'}-${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  const emDias = (n) => new Date(Date.now() + n * DIA).toISOString();
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c450-entrada', `ALTAS ${dm(2)}`, 'G5', 'entrada', '[]', '["ALTAS DO DOMINGO","SÓ AQUI"]', 'Domingo de Festa', ha(0), null, emDias(2), agoraIso, agoraIso);
  inserir.run('c450-produzindo', `ALTAS ${dm(3)}`, 'G5', 'produzindo', '["Dora Lima"]', '["HOJE","AMANHÃ","DOMINGO"]', 'Domingo de Festa', ha(0), null, emDias(3), agoraIso, agoraIso);
  inserir.run('c450-entregue', `ALTAS ${dm(-1)}`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Domingo de Festa', ha(2), ha(0), null, agoraIso, agoraIso);
  const preferir = (corpo) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': LIA, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const base = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  const larguras = (p) => p.locator('.prod-bloco[data-praca="G5"] .prod-coluna').evaluateAll((cs) => Object.fromEntries(cs.map((c) => [c.dataset.coluna, Math.round(c.getBoundingClientRect().width)])));
  const bloco = (p) => p.locator('.prod-bloco[data-praca="G5"]');
  try {
    // 1: a Entrada no completo e a Entregue no médio (a Produzindo no completo, de início)
    await preferir({ ...base, 'producoes.tamanhos': { entrada: 'completo', produzindo: 'completo', entregue: 'medio' } });
    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    await foto(p, 'computador', bloco(p));
    if (ANTES) { await ctx.close(); const m = await abrir(navegador, url, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); await cardDe(m.p, 'Novela Sinfonia').waitFor(); await foto(m.p, 'celular'); await m.ctx.close(); return; }
    const l = await larguras(p);
    assert.ok(Math.abs(l.entrada - l.produzindo) <= 2, `a Entrada no completo tem a largura da Produzindo (${JSON.stringify(l)})`);
    assert.ok(l.entregue < l.entrada - 20, `a Entregue no médio é mais estreita que as completas (${JSON.stringify(l)})`);
    // o botão da Entrada gira para o compacto: ela estreita; a Produzindo (completo) não muda de tamanho de card
    const girar = async (k) => { await bloco(p).locator(`.prod-coluna[data-coluna="${k}"] .prod-tamanho`).click(); await quieta(p); await p.waitForTimeout(400); };
    await girar('entrada'); // completo -> compacto
    const c = await larguras(p);
    assert.ok(c.entrada < l.entrada - 40, `a Entrada compacta estreitou (${JSON.stringify(c)})`);
    await girar('entrada'); // compacto -> médio
    const m = await larguras(p);
    assert.ok(m.entrada > c.entrada + 20 && m.entrada < m.produzindo - 20, `a Entrada média, entre a compacta e a completa (${JSON.stringify(m)})`);
    await girar('entrada'); // médio -> completo: volta à largura de antes
    const v = await larguras(p);
    assert.ok(Math.abs(v.entrada - l.entrada) <= 2, `a Entrada completa voltou à largura (${JSON.stringify(v)})`);
    // a Produzindo no compacto estreita (qualquer coluna segue o tamanho dela)
    await girar('produzindo');
    const pc = await larguras(p);
    assert.ok(pc.produzindo < v.produzindo - 40, `a Produzindo compacta estreitou (${JSON.stringify(pc)})`);
    await girar('produzindo'); await girar('produzindo'); // de volta ao completo
    // nada vaza do bloco; as colunas e o miolo cabem na área do bloco ou a rolagem é a da área
    const vaza = await p.locator('.prod-coluna').evaluateAll((cs) => cs.filter((c) => c.scrollWidth > c.clientWidth + 1).map((c) => c.dataset.coluna));
    assert.deepEqual(vaza, [], 'nada vaza das colunas');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    // a coluna rolada: nada passa por cima do topo dela (a pílula do designer, o "+", o marca-texto), nos três tamanhos
    {
      const ins = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, prioridade, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
      for (let i = 0; i < 24; i++) {
        ins.run(`c450-p${i}`, `Encontro Praças ${dm(4 + (i % 3))} (${i})`, 'G5', 'produzindo', i % 2 ? '["Dora Lima","Enzo Prado"]' : '["Dora Lima"]', '["HOJE","AMANHÃ","DOMINGO"]', 'Domingo de Festa', i % 3 === 0 ? 'ALTA' : null, ha(0), null, emDias(3 + (i % 4)), agoraIso, agoraIso);
        ins.run(`c450-e${i}`, `Encontro Praças ${dm(-1 - (i % 3))} (${i})`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Domingo de Festa', i % 3 === 0 ? 'ALTA' : null, ha(2), ha(0), null, agoraIso, agoraIso);
      }
      const rolada = await abrir(navegador, url, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
      const q = rolada.p;
      await cardDe(q, 'Novela Sinfonia').waitFor();
      await quieta(q);
      const mexer = async (k, t) => { while ((await bloco(q).locator(`.prod-coluna[data-coluna="${k}"]`).getAttribute('data-tamanho')) !== t) { await bloco(q).locator(`.prod-coluna[data-coluna="${k}"] .prod-tamanho`).click(); await quieta(q); } };
      const sobrepoe = () => q.locator('.prod-bloco[data-praca="G5"] .prod-colunas').evaluate(async (area) => {
        const falhas = [];
        for (const k of ['entrada', 'produzindo', 'entregue']) {
          const col = area.querySelector(`.prod-coluna[data-coluna="${k}"]`);
          const h = col.querySelector('h3');
          for (const y of [200, 400, 800, 1200]) {
            area.scrollTop = y;
            await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
            const r = h.getBoundingClientRect();
            for (let fx = 0.05; fx < 1; fx += 0.1) for (let fy = 0.1; fy < 1; fy += 0.2) {
              const x = r.left + r.width * fx; const yy = r.top + r.height * fy;
              const topo = document.elementsFromPoint(x, yy)[0];
              if (topo && !h.contains(topo) && !col.contains(topo) === false && topo !== col) falhas.push(`${k}@${y}: ${topo.className?.baseVal ?? topo.className}`);
            }
          }
          area.scrollTop = 0;
        }
        return [...new Set(falhas)];
      });
      for (const t of ['completo', 'medio', 'compacto']) {
        await mexer('produzindo', t); await mexer('entregue', t); await mexer('entrada', t);
        const falhas = await sobrepoe();
        assert.deepEqual(falhas, [], `com os cards ${t}, nada passa por cima do topo da coluna rolada`);
        if (t === 'completo') {
          await bloco(q).locator('.prod-colunas').evaluate((a) => { a.scrollTop = 500; });
          // a espera: a fenda assenta (a coberta em 1, as outras em 0) depois da rolagem e da transição
          await q.waitForFunction(() => {
            const cs = [...document.querySelectorAll('.prod-bloco[data-praca="G5"] .prod-coluna')];
            return cs.some((c) => 'coberta' in c.dataset) && cs.every((c) => Math.abs(Number(getComputedStyle(c.querySelector('h3'), '::after').opacity) - ('coberta' in c.dataset ? 1 : 0)) < 0.001);
          });
          await foto(q, 'computador-rolada', bloco(q));
          const fenda = await bloco(q).locator('.prod-coluna').evaluateAll((cs) => cs.map((c) => [c.dataset.coluna, 'coberta' in c.dataset, getComputedStyle(c.querySelector('h3'), '::after').opacity]));
          assert.ok(fenda.filter(([, c]) => c).every(([, , o]) => Number(o) > 0.99) && fenda.some(([, c]) => c), `a fenda aparece nas colunas com card por baixo (${JSON.stringify(fenda)})`);
        }
      }
      await rolada.ctx.close();
    }
    // o celular: uma coluna embaixo da outra, sem rolar para o lado, qualquer que seja o tamanho
    const cel = await abrir(navegador, url, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    await cardDe(cel.p, 'Novela Sinfonia').waitFor();
    await quieta(cel.p);
    const lado = await cel.p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert.ok(lado <= 1, `no celular, sem rolar para o lado (${lado})`);
    await foto(cel.p, 'celular');
    await cel.ctx.close();
    console.log('ok: #450: a largura da coluna segue o tamanho dos cards (completo = Produzindo, médio = Entrada, compacto = Entregue), em qualquer coluna, sem vazar e sem rolar no celular');
  } finally {
    await preferir({ ...base, 'producoes.tamanhos': { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' } });
  }
}

/**
 * #440, os três tamanhos de card: o botão no canto do topo de cada coluna gira o tamanho dos cards dela, compacto →
 * médio → completo, em todas as praças de uma vez, lembrado por pessoa (a preferência `producoes.tamanhos`). Na primeira
 * vez, a Entrada no médio, a Produzindo no completo e a Entregue no compacto; quem já tinha escolhido as compactas
 * (#412) fica com o que via. O compacto é o card de uma linha (as bolinhas, o título e a atração embaixo); o médio, o
 * card sem a lista das artes (a conta e o prazo); o completo, com a lista das artes e o prazo embaixo dela. Em todos, a
 * atração logo embaixo do título. O título curto ("ALTAS 5/12") fica numa linha em todos os tamanhos e colunas; o longo
 * quebra dentro do card, sem vazar.
 */
async function osTamanhosDo440(navegador, url, db, api) {
  const PASTA = process.env.CAPTURAS_440 || '';
  const ANTES = process.env.ANTES === '1';
  if (PASTA) mkdirSync(PASTA, { recursive: true });
  const foto = async (p, nome, alvo) => PASTA && (await quieta(p), await p.waitForTimeout(300), await (alvo ?? p).screenshot({ path: join(PASTA, `${ANTES ? 'antes' : 'depois'}-${nome}.png`) }));
  const agoraIso = new Date().toISOString();
  const emDias = (n) => new Date(Date.now() + n * DIA).toISOString();
  // o palco: no G5, um "ALTAS" curto em cada coluna (com a lista das artes e o prazo) e um título longo na Entrada
  const inserir = db.prepare('INSERT OR REPLACE INTO producoes (id, claquete, praca, etapa, designers, artes, atracao, entrada_em, entrega_em, prazo_em, criada_em, atualizada_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  inserir.run('c440-entrada', `ALTAS ${dm(2)}`, 'G5', 'entrada', '[]', '["ALTAS DO DOMINGO","SÓ AQUI"]', 'Domingo de Festa', ha(0), null, emDias(2), agoraIso, agoraIso);
  inserir.run('c440-produzindo', `ALTAS ${dm(3)}`, 'G5', 'produzindo', '["Dora Lima"]', '["HOJE","AMANHÃ","DOMINGO"]', 'Domingo de Festa', ha(0), null, emDias(3), agoraIso, agoraIso);
  inserir.run('c440-entregue', `ALTAS ${dm(-1)}`, 'G5', 'entregue', '["Enzo Prado"]', '["HOJE"]', 'Domingo de Festa', ha(2), ha(0), null, agoraIso, agoraIso);
  inserir.run('c440-longa', 'CHAMADA DO ESPECIAL DE FIM DE ANO COM TODOS OS ARTISTAS DA CASA 31/12', 'G5', 'entrada', '[]', '["HOJE"]', 'Especial de Fim de Ano', ha(0), null, null, agoraIso, agoraIso);
  const preferir = (corpo, email = LIA) => fetch(`${api}/eu/preferencias`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': email, 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const INICIO = { entrada: 'medio', produzindo: 'completo', entregue: 'compacto' };
  const limpo = { 'producoes.recolhidos': [], 'producoes.ordem': [], 'producoes.dias': {}, 'producoes.campanha': null, 'producoes.filtros': { semDesigner: false, meus: false }, 'producoes.visao': { visualizacao: 'kanban', agrupamento: 'praca' }, 'tema.estilo': 'classico' };
  const tamanhosNaTela = (p) => p.locator('.prod-bloco[data-praca="G5"] .prod-coluna:not(.fina)').evaluateAll((cs) => Object.fromEntries(cs.map((c) => [c.dataset.coluna, c.dataset.tamanho])));
  const bloco = (p) => p.locator('.prod-bloco[data-praca="G5"]');
  /** O card na tela: o tamanho que ele mostra, as linhas do título e onde fica a atração. */
  const comoEsta = (p, id) =>
    p.locator(`.prod-card[data-producao="${id}"]`).evaluate((c) => {
      const t = c.querySelector('.prod-claquete');
      const a = c.querySelector('.prod-atracao');
      const lista = c.querySelector('.prod-lista-artes');
      const rt = t.getBoundingClientRect();
      const ra = a.getBoundingClientRect();
      // o que fica entre o título e a atração (a atração vem logo embaixo do título, nada no meio)
      const noMeio = [...c.querySelectorAll('.prod-lista-artes, .prod-linha, .campanhas, .prod-pe')].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top >= rt.bottom - 1 && r.bottom <= ra.top + 1; }).map((e) => e.className);
      return {
        tamanho: c.classList.contains('uma') ? 'compacto' : lista ? 'completo' : 'medio',
        linhas: Math.round(rt.height / parseFloat(getComputedStyle(t).lineHeight)),
        atracaoEmbaixo: ra.top >= rt.bottom - 1 && Math.abs(ra.left - rt.left) < 6,
        noMeio,
        listaDepoisDaAtracao: !lista || lista.getBoundingClientRect().top >= ra.bottom - 1,
        conta: !!c.querySelector('.prod-artes'),
      };
    });
  try {
    await preferir(limpo);
    if (ANTES) {
      // o código de antes: só as capturas, no escuro
      const { ctx, p } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
      await cardDe(p, 'Novela Sinfonia').waitFor();
      await foto(p, 'computador-escuro');
      await foto(p, 'g5-escuro', bloco(p));
      await ctx.close();
      return;
    }
    // quem já tinha escolhido as compactas (#412) fica com o que via: a Produzindo compacta, a Entrada e a Entregue grandes
    assert.equal((await preferir({ 'producoes.compactas': ['produzindo'] }, CHEFE)).status, 200, 'a escolha antiga da outra pessoa');
    const antiga = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 } }, '#/designer/producoes', { email: CHEFE });
    await cardDe(antiga.p, 'Novela Sinfonia').waitFor();
    await quieta(antiga.p);
    assert.deepEqual(await tamanhosNaTela(antiga.p), { entrada: 'medio', produzindo: 'compacto', entregue: 'medio' }, 'a escolha antiga vira os tamanhos');
    await antiga.ctx.close();

    const { ctx, p, erros } = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'dark', deviceScaleFactor: 1 });
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    // a primeira vez: cada coluna no tamanho de antes
    assert.deepEqual(await tamanhosNaTela(p), INICIO, 'na primeira vez, a Entrada no médio, a Produzindo no completo e a Entregue no compacto');
    await foto(p, 'computador-escuro');
    await foto(p, 'g5-escuro-inicio', bloco(p));
    const confere = async (k, tamanho, onde) => {
      const id = `c440-${k}`;
      const c = await comoEsta(p, id);
      assert.equal(c.tamanho, tamanho, `${onde}: o card da ${k} no ${tamanho} (${JSON.stringify(c)})`);
      // o título curto numa linha, em todos os tamanhos
      assert.equal(c.linhas, 1, `${onde}: "ALTAS" numa linha na ${k} (${JSON.stringify(c)})`);
      // a atração logo embaixo do título, em todos os tamanhos; a lista, embaixo dela
      assert.ok(c.atracaoEmbaixo && !c.noMeio.length && c.listaDepoisDaAtracao, `${onde}: a atração embaixo do título na ${k} (${JSON.stringify(c)})`);
      // o médio tem a conta das artes; o compacto e o completo, não
      assert.equal(c.conta, tamanho === 'medio', `${onde}: a conta das artes só no médio (${JSON.stringify(c)})`);
    };
    for (const [k, t] of Object.entries(INICIO)) await confere(k, t, 'de início');
    // o título longo quebra dentro do card, sem vazar
    const longa = await p.locator('.prod-card[data-producao="c440-longa"]').evaluate((c) => {
      const t = c.querySelector('.prod-claquete');
      const r = c.getBoundingClientRect();
      const rt = t.getBoundingClientRect();
      return { linhas: Math.round(rt.height / parseFloat(getComputedStyle(t).lineHeight)), dentro: rt.right <= r.right + 0.5 && t.scrollWidth <= t.clientWidth + 1 };
    });
    assert.ok(longa.linhas > 1 && longa.dentro, `o título longo quebra dentro do card (${JSON.stringify(longa)})`);

    // ---------- o botão gira compacto → médio → completo, em cada coluna, em todas as praças ----------
    const ROTULO = { entrada: 'Entrada', produzindo: 'Produzindo', entregue: 'Entregue' };
    const NOME = { compacto: 'compacto', medio: 'médio', completo: 'completo' };
    const PROXIMO = { compacto: 'medio', medio: 'completo', completo: 'compacto' };
    let agora = { ...INICIO };
    for (const k of ['entrada', 'produzindo', 'entregue']) {
      for (let i = 0; i < 3; i++) {
        const t = agora[k];
        const botao = bloco(p).getByRole('button', { name: `Cards da ${ROTULO[k]}: ${NOME[t]}. Passar para ${NOME[PROXIMO[t]]}` });
        assert.equal(await botao.textContent(), '', `o botão da ${k} é só o ícone`);
        await botao.click();
        agora = { ...agora, [k]: PROXIMO[t] };
        await quieta(p);
        assert.deepEqual(await tamanhosNaTela(p), agora, `a ${k} girou para o ${PROXIMO[t]}`);
        // vale em todas as praças: a coluna do SP também (a fina, sem card, guarda o tamanho para quando abrir)
        assert.equal(await p.locator(`.prod-bloco[data-praca="SP"] .prod-coluna[data-coluna="${k}"]`).getAttribute('data-tamanho'), PROXIMO[t], `a ${k} do SP também no ${PROXIMO[t]}`);
        await confere(k, PROXIMO[t], `a ${k} no ${PROXIMO[t]}`);
      }
    }
    // os três tamanhos lado a lado, para a captura: a Entrada no compacto, a Produzindo no médio e a Entregue no completo
    const girarAte = async (k, alvo) => {
      while (agora[k] !== alvo) {
        await bloco(p).locator(`.prod-coluna[data-coluna="${k}"] .prod-tamanho`).click();
        agora = { ...agora, [k]: PROXIMO[agora[k]] };
      }
    };
    await girarAte('entrada', 'compacto');
    await girarAte('produzindo', 'medio');
    await girarAte('entregue', 'completo');
    await quieta(p);
    assert.deepEqual(await tamanhosNaTela(p), { entrada: 'compacto', produzindo: 'medio', entregue: 'completo' }, 'os três tamanhos lado a lado');
    await foto(p, 'g5-escuro-os-tres', bloco(p));
    // nada vaza, nada de unha
    const vaza = await p.locator('.prod-card').evaluateAll((cs) => cs.flatMap((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => { const x = e.getBoundingClientRect(); return x.width > 0 && (x.right > r.right + 1 || x.left < r.left - 1) && !e.parentElement.closest('.numa-linha'); }).map((e) => `${c.dataset.producao}: ${e.className}`); }));
    assert.deepEqual(vaza, [], 'nada vaza do card');
    const unhas = await p.locator('.prod-blocos').evaluate((raiz) => [...raiz.querySelectorAll('*')].filter((e) => { const c = getComputedStyle(e); return parseFloat(c.borderLeftWidth) > 1.5 || /inset \d{2,}px 0/.test(c.boxShadow) || parseFloat(c.borderInlineStartWidth) > 1.5; }).map((e) => e.className));
    assert.deepEqual(unhas, [], 'nada de unha');
    // lembrado: no servidor e depois de recarregar
    const esperado = { entrada: 'compacto', produzindo: 'medio', entregue: 'completo' };
    await p.waitForFunction((e) => fetch('/api/eu').then((r) => r.json()).then((j) => JSON.stringify(j.preferencias?.['producoes.tamanhos']) === e), JSON.stringify(esperado));
    await p.reload();
    await cardDe(p, 'Novela Sinfonia').waitFor();
    await quieta(p);
    assert.deepEqual(await tamanhosNaTela(p), esperado, 'depois de recarregar, como a pessoa deixou');
    assert.deepEqual(erros, [], 'sem erros na página');
    await ctx.close();
    // no claro, os três tamanhos (a captura)
    if (PASTA) {
      const claro = await abrir(navegador, url, { viewport: { width: 1920, height: 1000 }, colorScheme: 'light', deviceScaleFactor: 1 });
      await cardDe(claro.p, 'Novela Sinfonia').waitFor();
      await foto(claro.p, 'g5-claro-os-tres', bloco(claro.p));
      await claro.ctx.close();
    }
    console.log('ok: #440: os três tamanhos de card giram pelo botão da coluna, em todas as praças, lembrados (e a escolha antiga convertida); a atração embaixo do título em todos; o título curto numa linha, o longo quebra dentro');
  } finally {
    db.prepare("DELETE FROM producoes WHERE id LIKE 'c440-%'").run();
    await preferir({ ...limpo, 'producoes.tamanhos': INICIO });
  }
}
