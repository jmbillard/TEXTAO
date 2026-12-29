// A montagem comum das partes da bateria das Produções (#456): as constantes e os ajudantes de que mais de uma parte
// precisa (a Produção da arte fictícia, as datas, o `abrir`, o `cardDe`, o `quieta` e o `assentou`…) e a `montar`, que sobe
// o servidor de teste (banco temporário, o Vite, o Teable e o Trello falsos, nada sai para a rede) com as Produções
// carregadas e o navegador. Cada parte roda num processo, com a sua montagem e as suas portas; o que só uma parte usa
// fica no arquivo dela.
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('../tour.e2e.cjs');
const { abrirTela, cardDe: cardNaTela, abrirOQueEstaRecolhido, assentou } = require('../chegar.cjs');
const { semRolagemDeLado, escolherNoBalao, valorDoBalao } = require('../coerencia.cjs');

/** Os 44 px de toque, com a folga do arredondamento do subpixel (#335: a pílula media 43.99998 px, que é 44 na tela). */
const DEDO = 44 - 0.01;

const RAIZ = join(__dirname, '..', '..', '..');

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

/** O endereço da API do servidor montado (o `montar` deste processo). */
let apiMontada = '';

/** Abre a tela pelo helper (`chegar.cjs`; `ondeChegar` é o nome da tabela TELAS, ou um endereço `#/…` fora dela), com o vocabulário fictício; `leituras` junta as
    leituras das Produções (a releitura a cada minuto). */
async function abrir(navegador, url, opcoes, ondeChegar = 'producoes', { relogio = false, email = LIA, vocab = VOCAB, estilo } = {}) {
  const leituras = [];
  const tela = await abrirTela(navegador, { url, api: apiMontada }, ondeChegar || '#', {
    pessoa: email,
    estilo,
    contexto: opcoes,
    // vocab null: o vocabulário de verdade do servidor (#281: a atração cadastrada entra nele)
    vocab,
    async antes({ p }) {
      if (relogio) await p.clock.install();
      p.on('request', (r) => new URL(r.url()).pathname === '/api/producoes/por-praca' && leituras.push(r.url()));
    },
  });
  return { ctx: tela.ctx, p: tela.p, erros: tela.erros, aoTrello: tela.pedidosAoTrello, leituras };
}

/** O nome do dia no balão do prazo, sem a marca ao lado (#293: o "plantão" no sábado e no domingo): é o que o card
    mostra (#307: o quinto dia do balão é um sábado quando hoje é terça, e o rótulo saía "sáb 5/12plantão"). */
const nomeDoDia = (dia) => dia.locator('.n').evaluate((n) => {
  const c = n.cloneNode(true);
  for (const m of c.querySelectorAll('.cfg-escolher-marca')) m.remove();
  return c.textContent.trim();
});

/** No celular, o card aberto pode abrir com a cabeça já encolhida (#575: o Design não cabe acima do rodapé com ela
    aberta), e aí as campanhas ficam escondidas. O gesto para cima no começo abre a cabeça, como para a pessoa. A decisão
    sai com o card lido: espera a leitura antes de olhar. */
async function abrirACabeca(p, painel) {
  await painel.locator('.pa-arte, .cu-texto-pe').first().waitFor({ state: 'attached' });
  await assentou(p);
  const area = painel.locator('.cu-area');
  if (!(await area.evaluate((e) => e.classList.contains('encolhida')))) return;
  await painel.locator('.cu-cabeca').evaluate((e) => e.dispatchEvent(new WheelEvent('wheel', { deltaY: -2000, bubbles: true, cancelable: true })));
  await painel.locator('.cu-area:not(.encolhida)').waitFor();
  await assentou(p);
}

const capturar = async (p, nome) => {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  await p.waitForTimeout(400);
  await p.screenshot({ path: join(CAPTURAS, `${nome}.png`), fullPage: true });
};

const textos = async (l) => (await l.allTextContents()).map((t) => t.replace(/\s+/g, ' ').trim());

const hash = (p) => new URL(p.url()).hash;

/** O conjunto do quadro onde a praça mora: a Filmes, ou as Praças (todas as outras juntas, cada card com a sigla da praça). */
const conjuntoDaPraca = (praca) => (praca === 'FILMES' ? 'promeiro:filmes' : 'promeiro:pracas');

/** A coluna da etapa `k` do conjunto da praça no quadro (`promeiro:filmes/<etapa>` ou `promeiro:pracas/<etapa>`). */
const coluna = (p, praca, k) => p.locator(`.quadro-coluna[data-alvo="${conjuntoDaPraca(praca)}/${k}"]`);

/** O que separa os cards da praça dentro da coluna: nas Praças, a sigla dela no card; os VTs (praça sem opção, com o card
    na praça de origem, G5 ou RJ) pela claquete "VT ..."; os Filmes têm a coluna só deles. */
const DOS_VTS = /^\s*(RIO\s+)?VT\b/;
const daPraca = (p, praca) => {
  if (praca === 'FILMES') return {};
  const vt = p.locator('.prod-claquete', { hasText: DOS_VTS });
  if (praca === 'VTS') return { has: vt };
  return { has: p.locator('.prod-leve-sigla', { hasText: new RegExp(`^\\s*${praca}\\s*$`) }), hasNot: vt };
};

/** O que está recolhido na coluna (a Entregue começa assim, e os dias antigos dela) só monta os cards quando abre: abre a
    coluna e os dias, roda `ler` (que recebe os dias que estavam recolhidos: o nome e a conta deles) e deixa tudo como estava. */
async function comAColunaAberta(p, praca, k, ler) {
  const c = coluna(p, praca, k);
  if (!(await c.count())) return ler(new Map());
  const clicar = (l) => l.evaluate((el) => el.click());
  const recolhida = (await c.getAttribute('data-recolhida')) === 'true';
  if (recolhida) await clicar(c.locator('.quadro-coluna-nome'));
  const dias = new Map(await c.locator('.prod-dia[data-recolhido]').evaluateAll((ds) => ds.map((d) => [d.querySelector('.prod-dia-botao > span').textContent, d.querySelector('.prod-conta')?.textContent])));
  const botao = (dia) => c.locator('.quadro-subgrupo:not(.saindo .quadro-subgrupo) .prod-dia-botao').filter({ hasText: dia });
  for (const dia of dias.keys()) await clicar(botao(dia));
  const lido = await ler(dias);
  for (const dia of dias.keys()) if (await botao(dia).count()) await clicar(botao(dia));
  if (recolhida) await clicar(c.locator('.quadro-coluna-nome'));
  if (recolhida || dias.size) await assentou(p);
  return lido;
}

/** O card chegou à coluna, recolhida ou não. */
const chegouNaColuna = (p, praca, k, claquete) => comAColunaAberta(p, praca, k, () => coluna(p, praca, k).locator('.prod-card', { hasText: claquete }).waitFor({ state: 'attached' }));

/** Os cards da praça na coluna `k`. */
const cardsDaPraca = (p, praca, k) => coluna(p, praca, k).locator('.prod-card:not(.saindo .prod-card)').filter(daPraca(p, praca));

/** As claquetes da praça na coluna, só o nome (sem o sufixo das versões, #152, que versoesNosCards confere). */
const claquetes = (p, praca, k) =>
  comAColunaAberta(p, praca, k, () => cardsDaPraca(p, praca, k)
    .locator('.prod-claquete')
    .evaluateAll((es) => es.map((e) => [...e.querySelectorAll('.prod-claquete-texto')].map((t) => [...t.childNodes].filter((n) => !n.classList?.contains('sufixo-versoes')).map((n) => n.textContent).join('')).join('').replace(/\s+/g, ' ').trim())));

/** O "+ pedido" da Entrada onde a praça mora (nas Praças, o botão não leva a praça do card: a pessoa escolhe a dela no
    seletor do pedido): clica e, no pedido novo, deixa a praça escolhida. Devolve o painel. */
async function pedirNaPraca(p, praca, { escolher = true } = {}) {
  await coluna(p, praca, 'entrada').getByRole('button', { name: '+ pedido' }).click();
  const painel = p.getByRole('dialog');
  const dela = painel.locator('.pedido-pracas-lugar');
  await dela.waitFor();
  if (escolher && (await valorDoBalao(dela)) !== praca) {
    await escolherNoBalao(dela, { label: praca });
    // a pílula ignora o clique em até 250 ms depois de fechar o balão (#509): quem a abre de novo espera passar
    await p.waitForTimeout(300);
  }
  return painel;
}

/** As divisórias por dia da coluna que têm card da praça (o nome do dia, e "recolhida, N" quando está recolhida). */
const diasDaPraca = (p, praca, k) =>
  comAColunaAberta(p, praca, k, async (recolhidos) => {
    const dias = await coluna(p, praca, k).locator('.quadro-subgrupo').filter(daPraca(p, praca)).locator('.prod-dia-botao > svg + span').allTextContents();
    return dias.map((d) => (recolhidos.has(d) ? `${d} (recolhida, ${recolhidos.get(d)})` : d));
  });

const contas = async (p, praca) => {
  const n = [];
  for (const k of ['entrada', 'produzindo', 'entregue']) n.push(await comAColunaAberta(p, praca, k, () => cardsDaPraca(p, praca, k).count()));
  return n;
};

/** Abre a linha do tempo do card aberto (#349: ela vem sempre recolhida), e espera os itens. */
async function abrirOTempo(painel, tocar = false) {
  const botao = painel.getByRole('button', { name: 'Linha do tempo', exact: true });
  if ((await botao.getAttribute('aria-expanded')) !== 'true') await (tocar ? botao.tap() : botao.click());
  await painel.locator('.cu-gaveta.aberta').waitFor();
}

/** #403: as frases da linha do tempo do card aberto, com quem fez na frente (o data-card de cada evento é o
    "quando|frase"; na tela, o nome e a ação ficam em colunas), também as dos grupos recolhidos. */
const frasesDoTempo = (painel) => painel.locator('.cu-tempo-caixa .lt-lista .lt-item').evaluateAll((is) => is.filter((i) => !i.closest('.saindo')).map((i) => i.dataset.card.split('|').slice(1).join('|')));

/* #521: os controles da tela da arte moram na Dock (a faixa, no celular em pé). O filtro é a pílula com o nome na Dock
   aberta e o botão quadrado (o nome no aria-label) na recolhida e na faixa; na edição, a pílula do topo. */
const FILTROS = '[aria-label="Filtrar as produções"] .cfg-filtro';
const filtrosDaTela = (p) => p.locator(FILTROS);
const filtroDaTela = (p, nome) => p.locator(FILTROS, { hasText: nome }).or(p.locator(`${FILTROS}[aria-label="${nome}"]`));
const visualizacao = (p, id) => p.locator(`.dock-visualizacao [role="radio"][data-visualizacao="${id}"]`);

/** O card da claquete, como no quadro das Produções (o mesmo seletor em toda tela que tem o card das Produções). */
const cardDe = (p, claquete) => cardNaTela({ nome: 'producoes', p }, { claquete });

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
      // (#412: o título de uma linha corta o que passa dele com as reticências, de propósito: conta só a caixa dele; o da
      // linha da Lista, na densidade `linha`, também, com a sigla da praça ao lado)
      const deLinha = (e) => e.classList.contains('numa-linha') || (c.dataset.densidade === 'linha' && e.classList.contains('prod-claquete'));
      return [...c.querySelectorAll('*')].filter((e) => !e.closest('.botao-que-se-expande-texto') && !e.parentElement.closest('.numa-linha')).filter((e) => {
        const q = e.getBoundingClientRect();
        return q.width > 0 && (q.left < r.left - 0.5 || q.right > r.right + 0.5 || (e.scrollWidth > e.clientWidth + 1 && !deLinha(e)));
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
  assert.equal(await cardDe(p, 'Festa na Praça').locator('.sufixo-versoes').getAttribute('data-dica'), 'amanhã, das artes do roteiro', `${onde}: a dica da Festa diz de onde veio`);
  // #406: o roteiro dizer outra versão é transformação, não divergência: nenhum card avisa
  assert.ok(!/o roteiro diz|a planilha diz/.test(await p.locator('.prod-card').allInnerTexts().then((t) => t.join('\n'))), `${onde}: nenhum aviso de versão nos cards`);
  assert.equal(await nomeDe('Novela Sinfonia'), `Novela Sinfonia ${dm(2)} (AH)`, `${onde}: a Novela com o código da planilha, uma vez só`);
  assert.equal(await cardDe(p, 'Novela Sinfonia').locator('.sufixo-versoes').getAttribute('data-dica'), 'amanhã e hoje, da planilha da edição', `${onde}: a dica diz o que quer dizer e de onde veio`);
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
    // (#520: no quadro, quem desliza é o lugar do card, o `.quadro-lugar` em volta dele)
    const doCard = (e) => (e.classList?.contains('quadro-lugar') ? (e.querySelector('.prod-card') ?? e) : e);
    const nome = (x) => {
      const e = doCard(x);
      return e.dataset?.producao ? `card ${e.querySelector('.prod-claquete-texto')?.textContent.trim()}` : e.dataset?.praca !== undefined && e.classList.contains('prod-bloco') ? `bloco ${e.dataset.praca}` : e.className;
    };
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

/** O que o servidor escreveu no Trello: "MÉTODO /caminho ?consulta" (sem a chave e o token). */
const escrito = (u, metodo) => {
  const url = new URL(u);
  const consulta = [...url.searchParams].filter(([k]) => k !== 'key' && k !== 'token').map(([k, v]) => `${k}=${v}`).join('&');
  return `${metodo} ${url.pathname.replace(/^\/1/, '')}${consulta ? ` ?${consulta}` : ''}`;
};

/** Os designers do card: na linha, os nomes; no card da C3 (#402), as bolinhas (o nome de cada uma; a sua, #520, no
    botão de sair). */
const designersDe = async (c) => {
  if (await c.locator('.prod-designers').count()) return (await c.locator('.prod-designers').textContent()).trim();
  return (await c.locator('.prod-bolinhas .cu-bolinha').evaluateAll((bs) => bs.flatMap((b) => (b.classList.contains('prod-bolinha-resto') ? b.dataset.dica.split(', ') : [(b.getAttribute('aria-label') ?? b.closest('.prod-sair')?.dataset.dica ?? '').replace(/ \(você\).*$/, '')])))).join(', ');
};

/** A conta das artes do card (#569, "1 de 2 artes"): no card leve (#520), a da barra ("1 de 2") com a palavra; senão,
    a linha ou, em Produzindo (#402), o rótulo da lista das artes. */
const artesDoCard = async (c) => {
  if (await c.locator('.barra-das-artes-conta').count()) {
    const conta = (await c.locator('.barra-das-artes-conta').first().textContent()).trim();
    return `${conta} ${/ de 1$/.test(conta) ? 'arte' : 'artes'}`;
  }
  return (await c.locator('.prod-lista-artes ul').count()) ? c.locator('.prod-lista-artes ul').getAttribute('aria-label') : (await c.locator('.prod-artes').textContent()).trim();
};

const INDO = '.prod-mudar:disabled, .prod-pegar:disabled, .prod-card[aria-busy="true"]';

/** #520: o card na coluna recolhida (a Entregue começa assim) fica à vista: abre a coluna (`tocar`: com o dedo). */
async function aVista(p, c, tocar = false) {
  await abrirOQueEstaRecolhido(p, c);
  if (await c.isVisible()) return;
  const recolhida = p.locator('.quadro-coluna[data-recolhida]', { has: c });
  if (!(await recolhida.count())) return;
  const nome = recolhida.locator('.quadro-coluna-nome');
  await (tocar ? nome.tap() : nome.click());
  await c.waitFor();
  await assentou(p);
}

/** #402: mudar a etapa do card como a tela deixa: com as setas (o celular, a Lista), o botão; sem elas (o computador), o
    "+" pega da Entrada para Produzindo, e as outras vão com ← e → no card em foco. */
async function mudarNoCard(p, c, para) {
  await aVista(p, c);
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

/** Arrasta o card até a coluna com o mouse (o arrastar do navegador); `antes` olha a tela com o card no ar. */
async function arrastar(p, cardLoc, destino, antes = async () => {}) {
  const pega = await cardLoc.locator('.prod-claquete').boundingBox();
  await cardLoc.locator('.prod-claquete').hover();
  await p.mouse.down();
  // o card sai do lugar e a Produzindo vazia se abre (#159): o destino é medido depois que ela se abriu
  await p.mouse.move(pega.x + pega.width / 2 + 12, pega.y + pega.height / 2 + 4, { steps: 2 });
  await assentou(p);
  // #520: o destino fora da vista (o quadro rola de lado) vem para a vista, com o card no ar
  await destino.evaluate((e) => e.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
  await assentou(p);
  const caixa = await destino.boundingBox();
  await p.mouse.move(caixa.x + caixa.width / 2, caixa.y + Math.min(caixa.height / 2, 60), { steps: 8 });
  // #520: o quadro marca a coluna sob o ponteiro (aceita ou recusa); soltar antes disso soltava no lugar de antes
  await destino.and(p.locator('[data-sobre]')).waitFor({ timeout: 3000 }).catch(() => {});
  await antes();
  await p.mouse.up();
}

const calmo = (p) => p.waitForFunction((s) => !document.querySelector(s), INDO);

/** Os blocos recolhidos, na ordem da tela. */
/** As praças recolhidas (os blocos dos filmes e dos VTs, #217, ficam de fora: são conferidos à parte). */
const recolhidos = (p) => p.locator('.prod-bloco.recolhido:not([data-sem-opcao])').evaluateAll((bs) => bs.map((b) => b.dataset.praca));

/** As contagens do bloco recolhido: Entrada, Produzindo e Entregue. */
const contasRecolhido = async (p, praca) => (await textos(p.locator(`.prod-bloco[data-praca="${praca}"] .prod-contas-recolhido .prod-conta`))).map(Number);

/** As praças na ordem da tela. */
/** A ordem das praças na tela (sem os blocos dos filmes e dos VTs, #217, que ficam no fim). */
const ordemNaTela = (p) => p.locator('.prod-bloco:not([data-sem-opcao])').evaluateAll((bs) => bs.map((b) => b.dataset.praca));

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

/** Abre as praças recolhidas (o que não cabe) e espera cada uma abrir. */
async function abrirAsPracas(p, pracas, tocar = false) {
  await p.locator('.quadro-coluna, .prod-bloco').first().waitFor();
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
 * A montagem comum de cada parte: o servidor de teste (banco temporário, o Vite, o Teable e o Trello falsos) com as
 * Produções fictícias carregadas, e o navegador. Cada parte (um processo) monta o seu, com as suas portas. Devolve o
 * contexto que os passos recebem; `descer` fecha tudo.
 */
/** @param o.args os argumentos do Chromium (#529: o microfone falso)
 *  @param o.env variáveis a mais do servidor; o.n8n o fetch do n8n falso (#531, a transcrição da voz) */
async function montar({ args = [], env: envAMais = {}, n8n } = {}) {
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
  const s = await subir({ n8n, agendar: () => ({ unref() {} }), teable, pg: teable.abrirPg, trello, cadastros: (env, o) => criarCadastros(env, { ...o, buscar: teable }), env: { TRELLO_AVISO: '0', CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG, ...listas, TRELLO_KEY: 'chave-falsa', TRELLO_TOKEN: 'token-falso', TRELLO_QUADRO: 'quadroE2e', ...CADASTRO_DAS_ATRACOES, ...envAMais } });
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
  const navegador = await chromium.launch({ args });
  apiMontada = s.api;
  return {
    navegador,
    url: s.url,
    db: s.db,
    api: s.api,
    app: s.app,
    chamadasAoTrello,
    trelloFalso,
    cardsCriados,
    itensDe,
    naPrioridade,
    async descer() {
      await navegador.close();
      await s.descer();
    },
  };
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

/** A linha PRAZO da ficha tem um ícone de calendário só à vista, o do começo (a sugestão pede "outro dia" em texto, não um segundo calendário). */
async function umCalendarioSoNaLinhaDoPrazo(painel, nome) {
  const linha = painel.locator('.cu-par', { has: painel.locator('.cu-linha-prazo') });
  const calendarios = await linha.locator('svg').evaluateAll((es) => es.filter((e) => e.getClientRects().length > 0 && /^M4\.5 6\.25h15v14h-15z/.test(e.querySelector('path')?.getAttribute('d') ?? '')).length);
  assert.ok(calendarios <= 1, `${nome}: a linha das datas tem um calendário só (${calendarios} à vista)`);
}

/** A Festa na Praça com um evento: sem nenhum, a linha do tempo não abre (é só o rótulo). */
function comLinhaDoTempo(db) {
  const { id } = db.prepare("SELECT id FROM producoes WHERE claquete LIKE 'Festa na Praça%'").get();
  db.prepare("INSERT INTO eventos (id, producao_id, tipo, depois, quem_nome, quando, anotado_em) VALUES ('ev-e2e-linha-do-tempo', ?, 'designer-entrou', 'Lia Moraes', 'Lia Moraes', ?, ?)").run(id, ha(1), ha(1));
}

module.exports = { comLinhaDoTempo, abrirACabeca, umCalendarioSoNaLinhaDoPrazo, filtrosDaTela, filtroDaTela, visualizacao, aVista, montar, DEDO, RAIZ, chromium, devices, LIA, COMPUTADOR, RUI, CHEFE, EDU, CAPTURAS, VIDEO, GRAVACOES, VOCAB, DIA, agora, dm, ha, SEMANA, prazo, card, ANEXOS_NO_TRELLO, SHORT_LINKS, linha, PROJETOS, ARTE, abrir, nomeDoDia, semRolagemDeLado, capturar, textos, hash, coluna, cardsDaPraca, comAColunaAberta, chegouNaColuna, conjuntoDaPraca, claquetes, contas, daPraca, diasDaPraca, pedirNaPraca, abrirOTempo, frasesDoTempo, cardDe, medidasDosBlocos, passamDaBorda, versoesNosCards, gravarMovimento, movimento, quieta, assentou, escrito, designersDe, artesDoCard, INDO, mudarNoCard, ehLeituraDoChecklist, ehLeituraDaLista, leiturasDaLista, semAsLeituras, arrastar, calmo, recolhidos, contasRecolhido, ordemNaTela, PDF_DE_MENTIRA, PARAGRAFO, DOC_DA_FESTA, capturarOCard, abrirAsPracas, segurar, ladoALado, capturarOCardEm, chromium, devices };
