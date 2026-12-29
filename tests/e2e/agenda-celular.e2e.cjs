// Ponta a ponta da Agenda da fila, rodado à parte do vitest: `npm run e2e:agenda`.
//
// Sobe o servidor e o Vite como o e2e do tour (banco temporário, dados fictícios, nada sai para a rede). #455: a
// Agenda é a sanfona da semana (a mesma peça da Pauta, #378) na forma em colunas; confere cada dia do seletor com a sua
// coluna logo abaixo, alinhada, as 7 iguais, hoje marcado, nada mudando de largura no hover, cada coluna rolando sozinha
// (o dia cheio), os minicards inteiros (sem reticências, também no sem data, alinhado às colunas), o celular com o
// seletor e só o dia escolhido, a pílula das prioridades contando a semana, o dia que passou vazio sem texto
// (SO=sanfona roda só isso; com CAPTURAS=pasta, as capturas nos dois temas).
// No computador, troca de semana pelas setas e pelo "voltar para hoje" e confere, quadro a quadro, que o período conta
// (os meses apagados antes, sem mês errado à vista), que o resumo conta, que os cards saem e entram em vez de trocar de
// estalo, que as setas não saem do lugar e que nada anima na primeira carga nem com o movimento reduzido.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:agenda
//
// #267: o relógio do teste fica no fuso de São Paulo, o mesmo do app. Sem isso, entre 21h e meia-noite de São Paulo
// (meia-noite e 3h em UTC, o fuso do contêiner), o "hoje" do teste já era o dia seguinte, e o prazo "daqui a 2 dias"
// saía como "faltam 3 dias". O app conta certo, pelo dia de São Paulo (tests/card-resumido.test.ts).
process.env.TZ = 'America/Sao_Paulo';
const { mkdirSync, writeFileSync } = require('node:fs');
// #317: com CAPTURAS_317=pasta, as capturas do aviso do filtro das prioridades sem prioridade à vista
const CAPTURAS_317 = process.env.CAPTURAS_317 || '';
const { subir, contexto } = require('./tour.e2e.cjs');
const { letraAMao, textosInclinados, rolagemNosCantos, gestoDeLado, gestoVertical, centroDe, semCheckVerde, irAsPreferencias } = require('./coerencia.cjs');
const { esquemasDaRodada } = require('./variantes.cjs');

let chromium, devices;
try {
  ({ chromium, devices } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:agenda');
  process.exit(2);
}

const OUTRA = 'outra.pessoa@exemplo.com';
const LIA = 'lia.moraes@exemplo.com';
const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const diaMais = (n) => {
  const h = new Date();
  return new Date(h.getFullYear(), h.getMonth(), h.getDate() + n);
};

// os cards fictícios: [id, claquete, dia a partir de hoje (null: sem data), praça, artes]
const CARDS = [
  ['agdhoje1', 'CHAMADA_AUDITORIO', 0, 'RJ', 2],
  ['agdhoje2', 'CHAMADA_SERIE', 0, 'RJ', 5],
  ['agdhoje3', 'VINHETA_FUTEBOL', 0, 'BH', 3],
  ['agdamanha', 'CHAMADA_REALITY', 1, 'SP', 6],
  ['agdmais2a', 'CHAMADA_FILME', 2, 'RJ', 3],
  ['agdmais2b', 'CHAMADA_MUSICAL', 2, 'RJ', 2],
  ['agdmais3', 'CHAMADA_SHOW', 3, 'SP', 4],
  ['agdmais5', 'CHAMADA_ESPECIAL', 5, 'RJ', 5],
  ['agdmais8', 'TEASER_DOC', 8, 'SP', 3],
  ['agdontem1', 'TEASER_NOVELA', -1, 'RJ', 4],
  ['agdontem2', 'CHAMADA_JORNAL', -1, 'SP', 2],
  ['agdmenos4', 'TEASER_SERIE', -4, 'SP', 3],
  ['agdmenos20', 'CHAMADA_ESPORTE', -20, 'RJ', 2],
  ['agdsemdata1', 'VT_EVENTO_FICTICIO', null, 'RJ', 3],
  ['agdsemdata2', 'VT_INSTITUCIONAL', null, 'SP', 1],
];
/** Um instante `n` dias depois de hoje, à hora `h` (ISO). */
const instante = (n, h) => {
  const d = diaMais(n);
  d.setHours(h, 0, 0, 0);
  return d.toISOString();
};
// o andamento fictício (pela rota): um entregue (ontem) e um na lista de prioridade hoje, um produzindo amanhã; a
// entrada na produção de alguns (o critério "entrada"); os outros, que já estavam no Trello, ficam sem data por entrada
const ANDAMENTO = {
  agdhoje1: { status: ['FINALIZADO'], designers: ['Ana Arte'], entregue: true, entrega: instante(-1, 18), entrada: instante(-3, 10) },
  agdhoje2: { status: ['EM APROVAÇÃO'], designers: ['Bia Arte'], entregue: false, entrega: null, prioridade: true, entrada: instante(-1, 11) },
  agdhoje3: { status: ['PRODUZINDO'], designers: [], entregue: false, entrega: null, entrada: instante(0, 9) },
  // #222: o card de amanhã tem Produção com prazo hoje às 18h (por entrega, fica no dia do prazo)
  agdamanha: { status: ['PRODUZINDO'], designers: ['Caio Traço'], entregue: false, entrega: null, entrada: instante(0, 8), prazo: instante(0, 18) },
  agdsemdata1: { status: ['PRODUZINDO'], designers: [], entregue: false, entrega: null },
};
const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO.' }] }] };
const meta = (claquete, data, praca, extra = {}) => ({ claquete, titulo: claquete, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: data, capitulo: null, edicao: '', praca, redator: 'Redator Fictício', editor: 'Editora Fictícia', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'padrao', status: 'rascunho', ...extra });
const cabecalhos = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': OUTRA };

async function por(api, id, m, nArtes) {
  const agora = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: cabecalhos, body: JSON.stringify({ roteiro: { id, meta: m, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes }) });
  if (!r.ok) throw new Error(`semear ${id}: ${r.status} ${await r.text()}`);
}

/** A agenda fictícia, de vinte dias atrás a oito dias para a frente, mais o "sem data". */
async function semearAgenda(api) {
  for (const [id, nome, dia, praca, n] of CARDS) {
    const d = dia === null ? null : diaMais(dia);
    const claquete = d ? `${nome}_${d.getDate()}/${d.getMonth() + 1}` : nome;
    await por(api, id, meta(claquete, d ? isoLocal(d) : '', praca), n);
    const t = await fetch(`${api}/roteiros/${id}/trello`, { method: 'POST', headers: cabecalhos, body: JSON.stringify({ jaEsta: { card: id } }) });
    if (!t.ok) throw new Error(`semear ${id} no Trello: ${t.status} ${await t.text()}`);
  }
}

/** Um roteiro para revisar na fila: a agenda encolhe. */
const semearRevisao = (api) => por(api, 'agdfila1', meta(`CHAMADA_VIAGEM_${diaMais(3).getDate()}/${diaMais(3).getMonth() + 1}`, isoLocal(diaMais(3)), 'BH', { revisar: ['Data sem programa na grade'] }), 2);

/** O aparelho como o Playwright o descreve, sem a densidade de tela (as capturas ficam no tamanho de CSS). */
const aparelho = (nome) => {
  const { deviceScaleFactor, ...resto } = devices[nome];
  return resto;
};

/** Abre a tela no aparelho e espera a agenda (a sanfona da semana, #379). */
async function abrirNoCelular(navegador, url, nome, { pauta, ...opcoes } = {}) {
  const { ctx, p, erros } = await contexto(navegador, 'about:blank', { ...aparelho(nome), ...opcoes });
  await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
  // #334: a Pauta do vocabulário (a planilha, de onde vêm as versões da chamada): a rota mais nova vale
  if (pauta)
    await ctx.route('**/api/vocabulario', async (r) => {
      const vocab = await (await r.fetch()).json().catch(() => ({}));
      await r.fulfill({ json: { programas: [], redatores: [], editores: [], ...vocab, pauta } });
    });
  await p.goto(url);
  await p.waitForSelector('.secao-trello .sanfona');
  await p.waitForTimeout(900);
  return { ctx, p, erros };
}
const levarAteAAgenda = async (p) => {
  await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
  await p.waitForTimeout(400);
};

/* ---------- A Agenda na sanfona da semana (#379): a mesma peça da Pauta (#378) ---------- */

/** O dia `n` dias depois de hoje, como a sanfona o guarda (AAAA-MM-DD). */
const isoMais = (n) => isoLocal(diaMais(n));
/** Abre a agenda numa largura (ou num aparelho) e espera a sanfona. */
async function abrirAAgenda(navegador, url, opcoes) {
  const { ctx, p, erros } = await contexto(navegador, 'about:blank', opcoes);
  await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
  await p.goto(url);
  await p.waitForSelector('.secao-trello .sanfona');
  await p.waitForTimeout(1200);
  await levarAteAAgenda(p);
  return { ctx, p, erros };
}
/** O dia (AAAA-MM-DD) de um card fictício da agenda (CARDS). */
const diaDoCard = (id) => isoMais(CARDS.find((c) => c[0] === id)[2]);
/** Mostra o dia (#455): nas colunas, todos já estão à vista; no celular, escolhe o dia no seletor e espera ele embaixo. */
async function abrirODiaDaAgenda(p, dia) {
  if (await p.locator(`.secao-trello .sanfona-dia.em-coluna[data-coluna-dia="${dia}"]`).count()) return;
  await p.click(`.secao-trello .sanfona-celula[data-dia="${dia}"]`);
  await p.locator(`.secao-trello .sanfona-so-o-dia[data-coluna-dia="${dia}"]`).waitFor({ timeout: 5000 });
  await p.waitForTimeout(900);
}
/** Cada dia nas colunas (#455): a célula do seletor e a coluna embaixo dela (onde fica e a largura). */
const caixasDosDias = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('.secao-trello .sanfona [data-coluna-dia]')].map((e) => {
      const r = e.getBoundingClientRect();
      const c = e.querySelector('.sanfona-celula')?.getBoundingClientRect();
      const corpo = e.querySelector('.sanfona-aberto')?.getBoundingClientRect();
      const q = (x) => x && { esquerda: Math.round(x.left), largura: Math.round(x.width), topo: Math.round(x.top), base: Math.round(x.bottom) };
      return { dia: e.dataset.colunaDia, esquerda: Math.round(r.left), largura: Math.round(r.width), topo: Math.round(r.top + scrollY), base: Math.round(r.bottom + scrollY), celula: q(c), corpo: q(corpo) };
    }),
  );
const mesmasLarguras = (a, b) => a.length === b.length && a.every((x, i) => x.dia === b[i].dia && Math.abs(x.largura - b[i].largura) <= 1 && Math.abs(x.esquerda - b[i].esquerda) <= 1);
/** Cada minicard da agenda (os dias e o sem data): nada cortado, sem reticências, e o designer. */
const minicardsDaAgenda = (p) =>
  p.evaluate(() => {
    const dentro = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
    return [...document.querySelectorAll('.secao-trello :is(.sanfona, .sem-data) .card-semana[data-card]')]
      .filter((c) => c.getBoundingClientRect().width > 0)
      .map((c) => {
        const r = c.getBoundingClientRect();
        const claquete = c.querySelector('.card-semana-claquete');
        const cs = getComputedStyle(claquete);
        const pecas = [...c.querySelectorAll('.minicard-designer, .card-semana-sinal, .card-semana-ate')].filter((e) => e.getBoundingClientRect().width > 0);
        // o x de tirar da fila, quando à vista (sem hover, no toque), não fica por cima do designer nem da bolinha
        const lixo = c.querySelector('.card-lixo');
        const lr = lixo && +getComputedStyle(lixo).opacity > 0.5 && getComputedStyle(lixo).display !== 'none' ? lixo.getBoundingClientRect() : null;
        const cruza = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
        const av = c.querySelector('.minicard-designer .pauta-avatar');
        const nome = c.querySelector('.minicard-designer-nome');
        const caixa = (c.closest('.sanfona-dia, .sanfona-so-o-dia, .sem-data ul') ?? c.parentElement).getBoundingClientRect();
        return {
          id: c.dataset.card,
          largura: Math.round(r.width),
          esquerda: Math.round(r.left),
          altura: Math.round(r.height),
          // #455: nada cortado: a claquete quebra (sem reticências, sem o nowrap) e cabe inteira no card
          // cada pedaço do texto da claquete à vista dentro dela e do card (o grifo da prioridade pode passar de leve)
          inteira: cs.textOverflow !== 'ellipsis' && cs.whiteSpace !== 'nowrap' && cs.overflowX !== 'hidden' && (() => {
            const q = claquete.getBoundingClientRect();
            const textos = document.createTreeWalker(claquete, NodeFilter.SHOW_TEXT);
            const rects = [];
            for (let t = textos.nextNode(); t; t = textos.nextNode()) {
              const g = document.createRange();
              g.selectNodeContents(t);
              rects.push(...[...g.getClientRects()].filter((x) => x.width > 0));
            }
            return rects.length > 0 && rects.every((x) => x.left >= q.left - 0.5 && x.right <= q.right + 0.5 && dentro(x, r));
          })(),
          lixoPorCima: !!lr && pecas.some((e) => cruza(lr, e.getBoundingClientRect())),
          pecasDentro: pecas.every((e) => dentro(e.getBoundingClientRect(), r)),
          // nenhuma peça por cima do texto da claquete (ao lado dele ou, na coluna estreita, embaixo)
          pecasForaDaClaquete: pecas.every((e) => {
            const textos = document.createTreeWalker(claquete, NodeFilter.SHOW_TEXT);
            for (let t = textos.nextNode(); t; t = textos.nextNode()) {
              const g = document.createRange();
              g.selectNodeContents(t);
              if ([...g.getClientRects()].some((x) => x.width > 0 && cruza(x, e.getBoundingClientRect()))) return false;
            }
            return true;
          }),
          naColuna: dentro(r, caixa),
          avatar: av && av.getBoundingClientRect().width > 0 ? { texto: av.textContent, tam: Math.round(av.getBoundingClientRect().width) } : null,
          nome: nome && nome.getBoundingClientRect().width > 0 ? nome.textContent : null,
        };
      });
  });
const minicardsRuins = (cards) => cards.filter((c) => !c.inteira || c.lixoPorCima || !c.pecasDentro || !c.pecasForaDaClaquete || !c.naColuna);
/** Os dias à vista sem card: se há algum texto à vista na caixa, o que o leitor de tela ouve e a altura dela. */
const diasVazios = (p) =>
  p.evaluate(() =>
    [...document.querySelectorAll('.secao-trello [data-coluna-dia]')]
      .filter((d) => d.querySelector('.agenda-dia-aberto') && !d.querySelector('[data-card]'))
      .map((d) => {
        const lista = d.querySelector('.agenda-dia-aberto');
        const aVista = [...lista.querySelectorAll('li')].some((li) => li.textContent.trim() && li.getBoundingClientRect().width > 2 && li.getBoundingClientRect().height > 2);
        const caixa = d.querySelector('.sanfona-aberto') ?? d;
        const { paddingTop, paddingBottom } = getComputedStyle(caixa);
        // nas colunas, a caixa estica até a maior da semana: a do dia vazio, sozinha, é a lista mais o respiro
        const natural = Math.round(lista.getBoundingClientRect().height + parseFloat(paddingTop) + parseFloat(paddingBottom));
        return { dia: d.dataset.colunaDia, aVista, lido: lista.textContent.trim(), altura: Math.round(caixa.getBoundingClientRect().height), natural };
      }),
  );
/** Quantas colunas a lista do dia tem (as esquerdas diferentes dos cards dele). */
const colunasDoDia = (p, dia) => p.evaluate((d) => new Set([...document.querySelectorAll(`.secao-trello [data-coluna-dia="${d}"] .card-semana[data-card]`)].map((c) => Math.round(c.getBoundingClientRect().left))).size, dia);
/** O dia marcado no seletor (#455: nas colunas, hoje; no celular, o escolhido). */
const marcadas = (p) => p.evaluate(() => [...document.querySelectorAll('.secao-trello .sanfona-celula.marcada')].map((e) => e.dataset.dia));

/** Semeia `n` cards fictícios no dia `dia` (contado de hoje), para o dia cheio. */
async function semearMuitos(api, n, dia) {
  const d = diaMais(dia);
  for (let k = 1; k <= n; k++) {
    const id = `agdmuitos${k}`;
    await por(api, id, meta(`CHAMADA_CHEIA_${String(k).padStart(2, '0')}_${d.getDate()}/${d.getMonth() + 1}`, isoLocal(d), 'RJ'), 1);
    const t = await fetch(`${api}/roteiros/${id}/trello`, { method: 'POST', headers: cabecalhos, body: JSON.stringify({ jaEsta: { card: id } }) });
    if (!t.ok) throw new Error(`semear ${id} no Trello: ${t.status}`);
  }
}

/**
 * A Agenda em colunas (#455; a `SanfonaDaSemana` na forma em colunas, a mesma peça da Pauta; desfaz a forma empilhada
 * do #413): no tablet e no computador, cada dia do seletor com a sua coluna logo abaixo, na mesma esquerda e na mesma
 * largura, as 7 iguais; a célula do seletor é o cabeçalho da coluna (nada duplicado); hoje marcado (o de Brasília: o
 * relógio do teste fica em São Paulo). Os minicards empilham na coluna; nada cortado nem com reticências (também no sem
 * data, com os cards na largura e na esquerda dos das colunas). Passar o mouse não muda a largura de nada (sem a
 * espiada). No celular, o seletor e só o dia escolhido (hoje, de início). A pílula das prioridades conta a semana; o
 * dia vazio, passado ou não, é a caixa sem texto, da mesma altura (o leitor de tela ouve "nenhum card").
 */
async function sanfonaNaAgenda(navegador, url, conferir) {
  const faixas = [
    { nome: 'computador', opcoes: { viewport: { width: 1440, height: 900 } } },
    { nome: 'tablet', opcoes: { viewport: { width: 1024, height: 800 }, hasTouch: true } },
    { nome: 'celular', opcoes: aparelho('iPhone 13') },
  ];
  const hoje = isoMais(0);
  for (const f of faixas) {
    const rotulo = (t) => `colunas, ${f.nome}: ${t}`;
    const celular = f.nome === 'celular';
    const { ctx, p, erros } = await abrirAAgenda(navegador, url, f.opcoes);
    try {
      const peca = await p.evaluate(() => {
        const s = document.querySelector('.secao-trello .sanfona');
        return { classes: s.className, rotulo: s.getAttribute('aria-label') ?? s.querySelector('.sanfona-seletor[role="tablist"]')?.getAttribute('aria-label'), celulas: s.querySelectorAll('.sanfona-celula').length, dias: s.querySelectorAll('[data-coluna-dia]').length };
      });
      conferir((await p.locator('.secao-trello :is(.sanfona-espiada, .agenda-fechado, .agenda-fechado-mais, .sanfona-divisoria, .prod-dia-botao, .sanfona-empilhada)').count()) === 0, rotulo('sem a espiada, o "+N" nem os dias empilhados que abrem e fecham'));
      conferir((await marcadas(p)).join() === hoje, rotulo(`hoje (o de Brasília) marcado no seletor, e só ele (${(await marcadas(p)).join()})`));
      conferir((await p.textContent('.secao-trello-conta .cfg-filtro b')) === '1', rotulo('a pílula "prioridades 1" conta a semana'));
      conferir((await p.locator('.secao-trello .pauta-designers').count()) === 0, rotulo('sem o "Designers do dia"'));
      if (celular) {
        // o padrão do celular (#379): o seletor e só o dia escolhido embaixo; de início, hoje
        conferir(peca.classes.includes('sanfona-celular') && peca.rotulo === 'Dias da agenda' && peca.celulas === 7 && peca.dias === 1, rotulo(`o seletor e só o dia escolhido (${JSON.stringify(peca)})`));
        conferir((await p.getAttribute('.secao-trello .sanfona-so-o-dia', 'data-coluna-dia')) === hoje, rotulo('de início, o dia de hoje'));
        await abrirODiaDaAgenda(p, isoMais(2));
        conferir((await marcadas(p)).join() === isoMais(2) && (await p.getAttribute(`.secao-trello .sanfona-celula[data-dia="${isoMais(2)}"]`, 'aria-selected')) === 'true', rotulo('escolher outro dia no seletor marca ele e mostra ele embaixo'));
        conferir((await colunasDoDia(p, isoMais(2))) === 1, rotulo('os cards do dia um por linha'));
        await abrirODiaDaAgenda(p, hoje);
      } else {
        conferir(peca.classes.includes('sanfona-colunas') && peca.rotulo === 'Dias da agenda' && peca.celulas === 7 && peca.dias === 7, rotulo(`a sanfona da semana em colunas (${JSON.stringify(peca)})`));
        // cada célula do seletor em cima da sua coluna: a mesma esquerda e a mesma largura; as 7 iguais, na mesma linha
        const caixas = await caixasDosDias(p);
        const alinhadas = caixas.every((d) => Math.abs(d.celula.esquerda - d.corpo.esquerda) <= 1 && Math.abs(d.celula.largura - d.corpo.largura) <= 1 && d.corpo.topo >= d.celula.base && d.corpo.topo - d.celula.base <= 10);
        const iguais = caixas.every((d) => Math.abs(d.largura - caixas[0].largura) <= 1 && d.celula.topo === caixas[0].celula.topo && d.corpo.topo === caixas[0].corpo.topo);
        conferir(caixas.length === 7 && alinhadas && iguais, rotulo(`cada dia do seletor com a sua coluna logo abaixo, alinhada; as 7 iguais (${JSON.stringify(caixas.map((d) => `${d.dia.slice(5)} ${d.celula.esquerda}+${d.celula.largura}/${d.corpo.esquerda}+${d.corpo.largura}`))})`));
        // a célula é o cabeçalho: a data e a Conta aparecem uma vez só em cada dia
        const datas = await p.evaluate(() => [...document.querySelectorAll('.secao-trello .sanfona-dia[data-coluna-dia]')].map((e) => e.querySelectorAll('.sanfona-num, .sanfona-rotulo, .prod-dia-nome').length));
        conferir(datas.every((n) => n === 1), rotulo(`a data de cada dia num lugar só (${datas.join()})`));
        // os cards de hoje empilhados na coluna, um embaixo do outro
        const pilha = await p.evaluate((d) => [...document.querySelectorAll(`.secao-trello [data-coluna-dia="${d}"] .card-semana[data-card]`)].map((c) => Math.round(c.getBoundingClientRect().top)), hoje);
        conferir(pilha.length === 3 && (await colunasDoDia(p, hoje)) === 1 && pilha.every((t, i) => !i || t > pilha[i - 1]), rotulo(`os 3 cards de hoje empilhados na coluna (${pilha.join()})`));
        // passar o mouse por cima de um dia e de um card não muda a largura de nada (sem a espiada, #413)
        await p.hover(`.secao-trello .sanfona-dia[data-coluna-dia="${isoMais(4)}"] .sanfona-aberto`);
        await p.waitForTimeout(500);
        await p.hover('.secao-trello [data-card="agdhoje1"] .card-semana-claquete');
        await p.waitForTimeout(500);
        conferir(mesmasLarguras(caixas, await caixasDosDias(p)), rotulo('passar o mouse não muda a largura de nenhum dia'));
        await p.mouse.move(2, 2);
        await p.waitForTimeout(500);
      }
      // por exibição, o sem data não aparece; com um termo na lupa (o editor, que bate com todos), aparece
      conferir((await p.locator('.secao-trello .sem-data').count()) === 0, rotulo('por exibição, sem a faixa do "sem data"'));
      await p.keyboard.press('/');
      await p.keyboard.type('Editora Fictícia', { delay: 10 });
      await p.locator('.secao-trello .sem-data [data-card="agdsemdata1"]').waitFor({ timeout: 5000 });
      await p.waitForTimeout(700);
      if (!celular) {
        // o sem data embaixo: os cards na largura e na esquerda dos cards das colunas de cima
        const semData = await p.evaluate(() => [...document.querySelectorAll('.secao-trello .sem-data [data-card]')].map((c) => [Math.round(c.getBoundingClientRect().left), Math.round(c.getBoundingClientRect().width)]));
        const dasColunas = await p.evaluate(() => [...document.querySelectorAll('.secao-trello .sanfona-dia')].map((d) => d.querySelector('.card-semana[data-card]')).filter(Boolean).map((c) => [Math.round(c.getBoundingClientRect().left), Math.round(c.getBoundingClientRect().width)]));
        const casa = semData.every(([e, l]) => dasColunas.some(([e2, l2]) => Math.abs(e - e2) <= 1 && Math.abs(l - l2) <= 1));
        conferir(semData.length === 2 && casa, rotulo(`o sem data com os cards na largura e na esquerda dos das colunas (${JSON.stringify(semData)} / ${JSON.stringify(dasColunas)})`));
      }
      // nada cortado nem com reticências; o designer no minicard
      const cards = await minicardsDaAgenda(p);
      const ruins = minicardsRuins(cards);
      conferir(cards.length >= (celular ? 5 : 12) && ruins.length === 0, rotulo(`os minicards inteiros, sem reticências, nada cortado (${cards.length}; ${JSON.stringify(ruins)})`));
      const ana = cards.find((c) => c.id === 'agdhoje1');
      const sem = cards.find((c) => c.id === 'agdhoje3');
      // #455: no minicard estreito (até 140 px, a coluna do tablet), só a claquete e a bolinha
      if (ana && ana.largura <= 142) conferir(ana.avatar === null, rotulo(`no minicard estreito, sem o designer (${JSON.stringify(ana)})`));
      else conferir(ana?.avatar?.texto === 'AA' && ana.avatar.tam === 18 && (ana.largura >= 280 ? ana.nome === 'Ana' : ana.nome === null), rotulo(`o designer no minicard: o avatar de 18 px com as iniciais${ana?.largura >= 280 ? ' e o primeiro nome' : ''} (${JSON.stringify(ana)})`));
      conferir(sem && sem.avatar === null && sem.nome === null, rotulo('o card sem designer não mostra nada no lugar do avatar'));
      await p.keyboard.press('Escape');
      await p.waitForTimeout(700);

      // o dia vazio, o que passou e o que vem, é a caixa sem texto, com a mesma altura; o leitor de tela ouve que está
      // vazio. Três semanas à frente não há card nenhum: no celular, o dia escolhido; antes, a semana que passou
      await p.click('.secao-trello button[aria-label="Semana anterior"]');
      await p.waitForTimeout(1500);
      const passados = await diasVazios(p);
      await p.click('.secao-trello .voltar-hoje');
      await p.waitForTimeout(1500);
      for (let n = 0; n < 3; n++) await p.click('.secao-trello button[aria-label="Próxima semana"]');
      await p.waitForTimeout(2000);
      const futuros = await diasVazios(p);
      const semTexto = [...passados, ...futuros].every((d) => !d.aVista && d.lido === 'nenhum card');
      conferir(passados.length >= 1 && futuros.length === (celular ? 1 : 7) && semTexto && [...passados, ...futuros].every((d) => d.natural === 34) && futuros.every((d) => d.altura === 34) && (!celular || passados.every((d) => d.altura === 34)), rotulo(`o dia vazio, sem texto à vista, da mesma altura (${JSON.stringify({ passados, futuros })})`));
      conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), rotulo('a página não rola para o lado'));
      conferir((await rolagemNosCantos(p)).length === 0, rotulo('nenhuma barra de rolagem por cima de canto arredondado'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }

  // as outras larguras dos e2e: as colunas alinhadas (no celular, o dia escolhido), nada cortado
  for (const [nome, opcoes] of [['Galaxy S24', aparelho('Galaxy S24')], ['tablet 820px', { viewport: { width: 820, height: 900 }, hasTouch: true }], ['1240px', { viewport: { width: 1240, height: 900 } }], ['1680px', { viewport: { width: 1680, height: 1050 } }]]) {
    const rotulo = (t) => `colunas, ${nome}: ${t}`;
    const { ctx, p, erros } = await abrirAAgenda(navegador, url, opcoes);
    try {
      const caixas = await caixasDosDias(p);
      if (nome === 'Galaxy S24') conferir(caixas.length === 1 && caixas[0].dia === hoje, rotulo('o seletor e só o dia de hoje'));
      else conferir(caixas.length === 7 && caixas.every((d) => Math.abs(d.celula.esquerda - d.corpo.esquerda) <= 1 && Math.abs(d.celula.largura - d.corpo.largura) <= 1 && Math.abs(d.largura - caixas[0].largura) <= 1), rotulo('cada dia do seletor com a sua coluna logo abaixo, as 7 iguais'));
      const cards = await minicardsDaAgenda(p);
      const ruins = minicardsRuins(cards);
      conferir(cards.length >= (nome === 'Galaxy S24' ? 3 : 10) && ruins.length === 0, rotulo(`os minicards inteiros, nada cortado (${cards.length}; ${JSON.stringify(ruins)})`));
      conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), rotulo('a página não rola para o lado'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }
}

/**
 * O dia cheio: na Agenda, nenhuma coluna rola sozinha (a `semRolagemPropria` da sanfona): a roda do mouse dentro do
 * bloco do dia rola a página inteira, sem card cortado. No celular, o dia escolhido mostra todos e a página rola.
 * Semeia os cards cheios: roda por último.
 */
async function diaCheio(navegador, url, api, conferir) {
  const N = 90;
  await semearMuitos(api, N, 2);
  const cheio = isoMais(2);
  for (const [nome, opcoes] of [['computador 1440px', { viewport: { width: 1440, height: 900 } }], ['tablet 1024px', { viewport: { width: 1024, height: 800 }, hasTouch: true }], ['celular', aparelho('iPhone 13')]]) {
    const rotulo = (t) => `dia cheio, ${nome}: ${t}`;
    const { ctx, p, erros } = await abrirAAgenda(navegador, url, opcoes);
    try {
      if (nome === 'celular') {
        await abrirODiaDaAgenda(p, cheio);
        const m = await p.evaluate(() => ({ cards: [...document.querySelectorAll('.secao-trello .sanfona-so-o-dia .card-semana[data-card]')].filter((c) => c.getBoundingClientRect().height > 0).length, rolos: document.querySelectorAll('.secao-trello .sanfona-rolo').length, pagina: document.documentElement.scrollHeight, tela: innerHeight }));
        conferir(m.cards === N + 2 && m.rolos === 0 && m.pagina > m.tela, rotulo(`o dia escolhido mostra os ${N + 2} cards, e a página rola (${JSON.stringify(m)})`));
      } else {
        const coluna = `.secao-trello .sanfona-dia[data-coluna-dia="${cheio}"]`;
        const medida = () =>
          p.evaluate((sel) => {
            const cols = [...document.querySelectorAll('.secao-trello .sanfona-dia[data-coluna-dia]')];
            const a = document.querySelector(sel);
            const caixa = a.querySelector('.sanfona-aberto');
            const cards = [...a.querySelectorAll('.card-semana[data-card]')];
            return {
              rolos: [...document.querySelectorAll('.secao-trello .agenda-sanfona *')].filter((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1).length,
              pagina: Math.round(scrollY),
              cortado: cards.filter((c) => c.getBoundingClientRect().bottom > caixa.getBoundingClientRect().bottom + 0.5).length,
              alturas: [...new Set(cols.map((c) => Math.round(c.querySelector('.sanfona-aberto').getBoundingClientRect().height)))].length,
              cards: cards.length,
            };
          }, coluna);
        await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello .sanfona').getBoundingClientRect().top + scrollY - 70));
        await p.waitForTimeout(300);
        const antes = await medida();
        conferir(antes.rolos === 0 && antes.cortado === 0 && antes.cards === N + 2 && antes.alturas === 1, rotulo(`a coluna cheia não rola sozinha nem corta card, as outras da mesma altura (${JSON.stringify(antes)})`));
        const caixa = await p.locator(coluna).boundingBox();
        await p.mouse.move(caixa.x + caixa.width / 2, 400);
        await p.mouse.wheel(0, 600);
        await p.waitForTimeout(700);
        const depois = await medida();
        conferir(depois.pagina > antes.pagina + 300, rotulo(`a roda do mouse dentro do bloco do dia rola a página (${antes.pagina} → ${depois.pagina})`));
        if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/agenda-dia-cheio-${nome.replace(/\s+/g, '-')}.png` });
      }
      conferir((await rolagemNosCantos(p)).length === 0, rotulo('nenhuma barra de rolagem por cima de canto arredondado'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }
}

/** As capturas da Agenda em colunas (#455, com CAPTURAS=pasta): computador, tablet e celular, claro e escuro. */
async function capturasDaSanfona(navegador, url) {
  if (!CAPTURAS) return;
  mkdirSync(CAPTURAS, { recursive: true });
  for (const [nome, opcoes] of [['computador', { viewport: { width: 1440, height: 900 } }], ['tablet', { viewport: { width: 1024, height: 800 }, hasTouch: true }], ['celular', aparelho('iPhone 13')]]) {
    for (const tema of esquemasDaRodada()) {
      const { ctx, p } = await abrirAAgenda(navegador, url, { ...opcoes, colorScheme: tema });
      try {
        await p.screenshot({ path: `${CAPTURAS}/agenda-${nome}-${tema === 'dark' ? 'escuro' : 'claro'}${CAPTURAS_SUFIXO}.png` });
      } finally {
        await ctx.close();
      }
    }
  }
}

/** A agenda sempre reduzida (#285): com ou sem revisão na fila, o card só com a claquete (e a bolinha da etapa), e
    nenhuma escolha entre a forma grande e a reduzida. */
async function encolhida(navegador, url, conferir) {
  const { ctx, p, erros } = await abrirNoCelular(navegador, url, 'iPhone 13');
  try {
    conferir(await p.isVisible('.secao-trello.encolhida'), 'reduzida: a agenda na forma reduzida');
    conferir((await p.locator('.secao-trello .botao-texto', { hasText: /semana inteira|recolher a semana/ }).count()) === 0, 'reduzida: sem o "ver a semana inteira" nem o "recolher a semana"');
    const linhas = await p.locator('.secao-trello .card-semana .card-semana-linha').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 0).length);
    conferir(linhas === 0, `reduzida: o card só com a claquete, sem a linha de baixo (${linhas} à vista)`);
    conferir(erros.length === 0, `reduzida: nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`);
  } finally {
    await ctx.close();
  }
}

/* ---------- No computador: a semana de sete colunas ---------- */

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** O período de sete dias que começa `k` dias depois de hoje, como o computador escreve. */
const periodoDesde = (k) => {
  const [a, b] = [diaMais(k), diaMais(k + 6)];
  const mes = (d) => MESES[d.getMonth()].slice(0, 3);
  return `${a.getDate()}${a.getMonth() === b.getMonth() ? '' : ` ${mes(a)}`} – ${b.getDate()} ${mes(b)}`;
};
/** O período da semana `n` semanas a partir da de agora (que começa ontem). */
const periodoDaSemana = (n) => periodoDesde(7 * n - 1);
/** Os sete dias (AAAA-MM-DD) das colunas da sanfona na semana `n` (#379: as datas trocam de uma vez, não contam). */
const numerosDaSemana = (n) => Array.from({ length: 7 }, (_, i) => isoMais(7 * n - 1 + i)).join(' ');
/** O que sai e entra na troca de semana da sanfona: os cards e o vazio dos dias (Biblioteca.tsx, DA_SEMANA_NA_SANFONA). */
const DA_SEMANA = '.agenda-dia-aberto > li';

// a cada quadro: o instante, o período como se vê (o mês apagado, ou dentro de uma vaga que fecha transparente, não
// conta: ele está na página, mas não à vista) e se algum mês está à vista, os números das colunas, as marcas, o resumo,
// as setas, os cards meio transparentes e as animações em curso nas marcas do dia. Cada fase começa um laço novo, que
// substitui o anterior: sem isso, a terceira fase gravaria cada quadro três vezes (e as cópias pareceriam quadros
// parados no meio de um movimento)
const QUADROS_DO_COMPUTADOR = () => {
  window.__log = [];
  const laco = (window.__laco = (window.__laco ?? 0) + 1);
  const f = () => {
    if (window.__laco !== laco) return;
    const sec = document.querySelector('.secao-trello');
    const b = sec.querySelector('.semana-nav b');
    const setas = [...sec.querySelectorAll('.semana-nav .botao-icone')].map((e) => Math.round(e.getBoundingClientRect().left * 10) / 10);
    const aVista = (e) => {
      for (let x = e; x && x !== b; x = x.parentElement) if (+getComputedStyle(x).opacity <= 0.05) return false;
      return true;
    };
    const ocultos = [...b.querySelectorAll('.p-mes')].filter((m) => !aVista(m));
    const textos = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
    let periodo = '';
    for (let t = textos.nextNode(); t; t = textos.nextNode()) if (!ocultos.some((m) => m.contains(t))) periodo += t.textContent;
    window.__log.push({
      t: performance.now(),
      periodo,
      mesAVista: [...b.querySelectorAll('.p-mes')].some((m) => aVista(m)),
      // #379: as colunas da sanfona (as datas trocam de uma vez) e o rótulo de hoje no cabeçalho
      numeros: [...sec.querySelectorAll('.sanfona-dia[data-coluna-dia]')].map((e) => e.dataset.dia).join(' '),
      marcas: sec.querySelector('.sanfona-celula.marcada.hoje')?.dataset.dia ?? '',
      hojeEmDestaque: !!sec.querySelector('.sanfona-dia.em-coluna.hoje .sanfona-aberto.hoje'),
      escrevendo: false,
      resumo: sec.querySelector('.secao-trello-conta').textContent,
      esquerda: setas[0],
      direita: setas[1],
      transparentes: [...sec.querySelectorAll('.agenda-dia-aberto > li')].filter((e) => +getComputedStyle(e).opacity < 0.95).length,
      animando: document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity && sec.contains(a.effect?.target ?? null)),
    });
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};

// a linha do tempo da página a um quarto da velocidade, pelo CDP, nas fases que medem uma animação quadro a quadro.
// O app anima pelo relógio dela (document.timeline: as animações, as vagas e o relógio da contagem), não pelos
// quadros. Com a máquina carregada, os quadros rareiam (intervalos de 100 a 300 ms medidos), e em velocidade normal uma
// animação de 300 a 400 ms cabia em um ou dois quadros: o teste via o salto direto para o fim (#183). Mais devagar,
// cada passo do caminho fica à vista por mais quadros, e o que se mede (o caminho, a ordem, nada de estalo) é o mesmo
const TAXA_DA_LINHA_DO_TEMPO = 0.25;
// uma sessão do CDP por página, aberta até o fim dela: ao fechar a sessão, a linha do tempo volta à velocidade normal
const sessoes = new WeakMap();
async function linhaDoTempoDevagar(ctx, p, devagar = true) {
  if (!sessoes.has(p)) {
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Animation.enable');
    sessoes.set(p, cdp);
  }
  await sessoes.get(p).send('Animation.setPlaybackRate', { playbackRate: devagar ? TAXA_DA_LINHA_DO_TEMPO : 1 });
}

// a agenda parou de animar: nenhuma animação em curso nela e o resumo igual por quatro quadros seguidos, depois de
// alguma ter começado (ou quarenta quadros sem nenhuma, com o movimento reduzido). As fases esperam por esse estado,
// e não por um tempo fixo, que com a linha do tempo mais devagar acabaria no meio
const AGENDA_PARADA = () =>
  new Promise((ok) => {
    let quietos = 0;
    let mexeu = false;
    let resumo = null;
    const f = () => {
      const sec = document.querySelector('.secao-trello');
      const animando = document.getAnimations().some((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity && sec.contains(a.effect?.target ?? null));
      const r = sec.querySelector('.secao-trello-conta')?.textContent;
      if (animando || r !== resumo) {
        mexeu ||= animando;
        quietos = 0;
        resumo = r;
      } else quietos++;
      if ((mexeu && quietos >= 4) || quietos >= 40) ok(true);
      else requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
const agendaParada = (p) => Promise.race([p.evaluate(AGENDA_PARADA), p.waitForTimeout(20000)]);

// a troca de semana aconteceu (algo animou na agenda ou, com o movimento reduzido, a semana à vista mudou) e terminou:
// os últimos quadros gravados iguais, sem animação em curso (a contagem, o período, o resumo, as marcas e os cards
// parados) e com o mês à vista. O mês conta porque a contagem anda por um relógio sem elemento, que não aparece nas
// animações da página: na virada do mês, os números ficam parados na partida enquanto os meses apagam, e só o mês
// apagado diz que ela ainda não acabou. É por esse estado, e não por um tempo fixo, que cada fase espera
const SEMANA_PARADA = () => {
  const log = window.__log ?? [];
  const ultimos = log.slice(-4);
  const igual = (q) => JSON.stringify([q.periodo, q.numeros, q.marcas, q.resumo, q.esquerda]);
  const mudou = log.some((q) => q.animando) || (log.length > 0 && igual(log[0]) !== igual(log[log.length - 1]));
  return mudou && ultimos.length === 4 && ultimos.every((q) => igual(q) === igual(ultimos[0]) && q.mesAVista && !q.animando && q.transparentes === 0 && !q.escrevendo);
};

/** Anota cada animação feita por código dentro da agenda (o elemento), desde antes de a página carregar. */
const ANOTAR_ANIMACOES = () => {
  window.__animadas = [];
  const animar = Element.prototype.animate;
  Element.prototype.animate = function (...args) {
    if (this.closest?.('.secao-trello')) window.__animadas.push({ conta: !!this.closest('.secao-trello-conta'), el: `${this.className?.baseVal ?? this.className}`.trim() });
    return animar.apply(this, args);
  };
};

/** A semana do computador: a primeira carga parada, a troca pelas setas e pelo "voltar para hoje" e o movimento reduzido. */
async function computador(navegador, url, conferir) {
  for (const reduzido of [false, true]) {
    const rotulo = (t) => `computador${reduzido ? ' (movimento reduzido)' : ''}: ${t}`;
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 }, reducedMotion: reduzido ? 'reduce' : 'no-preference' });
    try {
      await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
      await ctx.addInitScript(ANOTAR_ANIMACOES);
      await p.goto(url);
      await p.waitForSelector('.secao-trello .sanfona');
      await p.waitForTimeout(1200);
      // a primeira carga: só anima o que o celular também anima, o resumo quando o andamento chega ("· 1 entregue" abre
      // a vaga); o período, os números, as marcas do dia e os cards ficam parados
      const naCarga = await p.evaluate(() => window.__animadas);
      const foraDoResumo = naCarga.filter((a) => !a.conta);
      conferir(foraDoResumo.length === 0 && (!reduzido || naCarga.length === 0), rotulo(`na primeira carga, só o resumo anima, como no celular${foraDoResumo.length ? `: ${foraDoResumo.map((a) => a.el).join(', ')}` : ''}`));
      await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
      const topo = () => p.evaluate(() => [document.querySelector('.secao-trello .semana-nav b').textContent, [...document.querySelectorAll('.secao-trello .sanfona-dia[data-coluna-dia]')].map((e) => e.dataset.dia).join(' '), document.querySelector('.secao-trello .sanfona-celula.marcada.hoje')?.dataset.dia ?? '']);
      const [per, nums, marcas] = await topo();
      conferir(per === periodoDaSemana(0) && nums === numerosDaSemana(0) && marcas === isoMais(0), rotulo(`abre na semana de agora, com hoje marcado: "${per}", ${nums}, ${marcas}`));
      conferir(!(await p.isVisible('.secao-trello .voltar-hoje')), rotulo('na semana de agora, sem o "voltar para hoje"'));

      await linhaDoTempoDevagar(ctx, p);
      const fase = async (fn) => {
        await p.evaluate(QUADROS_DO_COMPUTADOR);
        await fn();
        await p.waitForFunction(SEMANA_PARADA, null, { timeout: 20000 }).catch(() => {});
        const log = await p.evaluate(() => window.__log);
        await p.evaluate(() => (window.__log = []));
        return log;
      };
      const distintos = (log, campo) => [...new Set(log.map((q) => q[campo]))];
      const conferirTroca = (log, n, de, para) => {
        const ultimo = log[log.length - 1];
        conferir(ultimo.periodo === periodoDaSemana(para) && ultimo.numeros === numerosDaSemana(para), rotulo(`${n}: chega à semana certa ("${ultimo.periodo}")`));
        const meio = distintos(log, 'numeros').filter((x) => x !== numerosDaSemana(de) && x !== numerosDaSemana(para));
        const periodos = distintos(log, 'periodo');
        // as semanas inteiras entre a partida e a chegada (dois toques seguidos, sem movimento, passam por uma delas)
        const semanas = Array.from({ length: Math.abs(para - de) + 1 }, (_, k) => de + k * Math.sign(para - de));
        if (reduzido) {
          conferir(meio.every((x) => semanas.some((w) => numerosDaSemana(w) === x)) && periodos.every((x) => semanas.some((w) => periodoDaSemana(w) === x)), rotulo(`${n}: só a troca, sem contar`));
          conferir(log.every((q) => q.transparentes === 0 && !q.escrevendo), rotulo(`${n}: os cards e as marcas só trocam`));
          return;
        }
        // #379: na sanfona (a peça da Pauta), as datas das colunas trocam de uma vez, quando a semana nova entra
        conferir(meio.every((x) => semanas.some((w) => numerosDaSemana(w) === x)), rotulo(`${n}: as colunas trocam de semana inteira, sem datas no meio`));
        conferir(periodos.length >= 3, rotulo(`${n}: o período conta junto (${periodos.length} períodos)`));
        // com o mês à vista, o período é sempre um período de verdade (sete dias seguidos com os meses deles)
        const deVerdade = new Set();
        for (let k = Math.min(de, para) * 7 - 1; k <= Math.max(de, para) * 7 - 1; k++) deVerdade.add(periodoDesde(k));
        const errado = log.filter((q) => q.mesAVista && !deVerdade.has(q.periodo));
        conferir(errado.length === 0, rotulo(`${n}: nenhum mês errado à vista${errado.length ? ` (${errado[0].periodo})` : ''}`));
        conferir(log.some((q) => q.transparentes > 0), rotulo(`${n}: os cards saem e entram, sem trocar de estalo`));
        conferir(distintos(log, 'direita').length === 1, rotulo(`${n}: a seta da direita não sai do lugar`));
        conferir(distintos(log, 'esquerda').length === 1, rotulo(`${n}: a seta da esquerda não sai do lugar (${distintos(log, 'esquerda').join(', ')})`));
      };

      let log = await fase(() => p.click('.secao-trello button[aria-label="Próxima semana"]'));
      conferirTroca(log, 'semana seguinte', 0, 1);
      conferir(log[log.length - 1].marcas === '', rotulo('semana seguinte: sem as marcas do dia'));
      if (!reduzido) conferir(distintos(log, 'resumo').length >= 3, rotulo(`semana seguinte: o resumo conta (${distintos(log, 'resumo').join(' → ')})`));
      conferir(await p.isVisible('.secao-trello .voltar-hoje'), rotulo('semana seguinte: o "voltar para hoje" aparece'));

      log = await fase(async () => {
        await p.click('.secao-trello button[aria-label="Semana anterior"]');
        await p.waitForTimeout(60);
        await p.click('.secao-trello button[aria-label="Semana anterior"]');
      });
      conferirTroca(log, 'duas para trás, seguidas', 1, -1);

      log = await fase(() => p.click('.secao-trello .voltar-hoje'));
      conferirTroca(log, 'voltar para hoje', -1, 0);
      const fim = log[log.length - 1];
      conferir(fim.marcas === isoMais(0) && fim.hojeEmDestaque, rotulo('voltar para hoje: hoje marcado de novo, com a coluna de hoje em destaque'));
      await p.waitForTimeout(400);
      conferir(!(await p.isVisible('.secao-trello .voltar-hoje')), rotulo('de volta em hoje, o "voltar para hoje" sai'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }
}

/* ---------- O card aberto que perde a data e a troca de critério sem corte nem salto ---------- */

const duasLarguras = () => [['computador, 1440', { viewport: { width: 1440, height: 900 } }], ['iPhone 13', aparelho('iPhone 13')]];

/** A data de exibição de um roteiro mudada por fora ('' apaga), como outra pessoa faria: a tela atualiza ao vivo. */
async function mudarAExibicao(api, id, data) {
  const lido = await (await fetch(`${api}/roteiros/${id}`, { headers: cabecalhos })).json();
  const roteiro = lido.roteiro ?? lido;
  roteiro.meta.dataExibicao = data;
  roteiro.revisao += 1;
  roteiro.atualizadoEm = new Date().toISOString();
  const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: cabecalhos, body: JSON.stringify({ roteiro, nArtes: 2 }) });
  if (!r.ok) throw new Error(`mudar a data de ${id}: ${r.status} ${await r.text()}`);
}

/** Por exibição, o card aberto a partir do dia perde a data em outro lugar: continua aberto, na faixa, com o que se
    digitava; a data que volta o leva de volta ao dia, sem fechar. Ao fechar sem data, sai da vista com movimento, o foco
    vai para a aba do critério, e ele não reabre sozinho quando a data volta. */
async function cardAbertoPerdeAData(navegador, url, api, conferir) {
  const id = 'agdmais2a';
  const data = diaDoCard(id);
  for (const [nome, opcoes] of duasLarguras()) {
    const rotulo = (t) => `card aberto que perde a data, ${nome}: ${t}`;
    const { ctx, p, erros } = await abrirAAgenda(navegador, url, opcoes);
    try {
      await abrirODiaDaAgenda(p, data);
      await p.locator(`.secao-trello .sanfona [data-card="${id}"] .card-semana-abrir`).click();
      const dialogo = p.locator('.card-aberto[role="dialog"]');
      await dialogo.waitFor({ timeout: 5000 });
      await p.waitForTimeout(500);
      await dialogo.locator('button.cu-titulo').click();
      const campo = dialogo.locator('.cu-titulo-campo');
      await campo.fill('TEXTO AINDA SEM GUARDAR');
      const estado = async () => ({
        dialogos: await dialogo.count(),
        texto: (await campo.count()) ? await campo.inputValue() : null,
        focoNoCampo: await p.evaluate(() => document.activeElement?.classList.contains('cu-titulo-campo') ?? false),
        naFaixa: await p.locator(`.secao-trello .sem-data [data-card="${id}"]`).count(),
      });
      const esperar = async (seletor) => {
        await p.locator(seletor).first().waitFor({ state: 'attached', timeout: 8000 }).catch(() => {});
        await p.waitForTimeout(900);
      };
      const intacto = (e, naFaixa) => e.dialogos === 1 && e.texto === 'TEXTO AINDA SEM GUARDAR' && e.focoNoCampo && e.naFaixa === naFaixa;
      await mudarAExibicao(api, id, '');
      await esperar(`.secao-trello .sem-data [data-card="${id}"]`);
      let e = await estado();
      conferir(intacto(e, 1), rotulo(`sem a data, continua aberto, na faixa, com o que se digitava (${JSON.stringify(e)})`));
      await mudarAExibicao(api, id, data);
      await p.locator('.secao-trello .sem-data').waitFor({ state: 'detached', timeout: 8000 }).catch(() => {});
      await p.waitForTimeout(900);
      e = await estado();
      conferir(intacto(e, 0), rotulo(`a data volta e o card aberto nem fecha (${JSON.stringify(e)})`));
      await mudarAExibicao(api, id, '');
      await esperar(`.secao-trello .sem-data [data-card="${id}"]`);
      // o primeiro Esc larga o campo, o segundo fecha o card
      await p.keyboard.press('Escape');
      await p.evaluate(() => {
        window.__fechando = false;
        const f = () => {
          if (document.querySelector('.secao-trello .vaga-y.saindo .sem-data, .secao-trello .sem-data .vaga-y.saindo')) window.__fechando = true;
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
      await p.keyboard.press('Escape');
      await dialogo.waitFor({ state: 'detached', timeout: 5000 });
      await p.waitForTimeout(900);
      conferir((await p.locator('.secao-trello .sem-data').count()) === 0 && (await p.evaluate(() => window.__fechando)), rotulo('fechado, sai da vista com a vaga fechando'));
      const foco = await p.evaluate(() => document.activeElement?.dataset.criterio ?? document.activeElement?.tagName);
      conferir(foco === 'exibicao', rotulo(`o foco vai para a aba do critério (${foco})`));
      await mudarAExibicao(api, id, data);
      await p.waitForTimeout(3000);
      conferir((await dialogo.count()) === 0, rotulo('a data volta e o card não reabre sozinho'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await mudarAExibicao(api, id, data);
      await ctx.close();
    }
  }
}

/** Na semana anterior, com os "dias anteriores" abertos, o mesmo card está na coluna e na lista de baixo: quem abre pelo de
    baixo volta para ele. */
async function cardEmDoisLugares(navegador, url, conferir) {
  const { ctx, p, erros } = await abrirAAgenda(navegador, url, { viewport: { width: 1440, height: 900 } });
  const rotulo = (t) => `o mesmo card em dois lugares: ${t}`;
  try {
    await p.getByRole('button', { name: 'Semana anterior' }).click();
    await p.getByRole('button', { name: 'dias anteriores' }).click();
    await p.waitForTimeout(1500);
    const id = await p.evaluate(() => [...document.querySelectorAll('.secao-trello .semana-avulsa:not(.sem-data) [data-card]')].map((c) => c.dataset.card).find((c) => document.querySelector(`.secao-trello .sanfona [data-card="${c}"]`)));
    conferir(!!id, rotulo(`há um na coluna e nos dias anteriores (${id})`));
    await p.locator(`.secao-trello .semana-avulsa:not(.sem-data) [data-card="${id}"] button`).first().click();
    await p.locator('.card-aberto[role="dialog"]').waitFor({ timeout: 5000 });
    await p.waitForTimeout(600);
    await p.keyboard.press('Escape');
    await p.locator('.card-aberto[role="dialog"]').waitFor({ state: 'detached', timeout: 5000 });
    await p.waitForTimeout(300);
    const onde = await p.evaluate(() => (document.activeElement?.closest('.semana-avulsa') ? 'dias anteriores' : document.activeElement?.closest('.sanfona') ? 'coluna' : document.activeElement?.tagName));
    conferir(onde === 'dias anteriores', rotulo(`fechado, o foco volta ao de baixo (${onde})`));
    conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
  } finally {
    await ctx.close();
  }
}

// a troca quadro a quadro, sem depender da velocidade da máquina: o clique na aba e, com as animações paradas, a linha
// do tempo percorrida de 20 em 20 ms. Em cada ponto, a altura da seção e quantos cards estão cortados por uma caixa em
// volta (a vaga, a coluna, o que rola)
const QUADROS_DA_TROCA = async (para) => {
  const secao = document.querySelector('.secao-trello');
  const cortado = (c) => {
    const r = c.getBoundingClientRect();
    for (let p = c.parentElement; p && p !== secao; p = p.parentElement) {
      const o = getComputedStyle(p);
      if (o.overflowX === 'visible' && o.overflowY === 'visible') continue;
      const q = p.getBoundingClientRect();
      if (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1) return true;
    }
    return false;
  };
  const medir = () => {
    const cards = [...secao.querySelectorAll('[data-card]')].filter((c) => !c.closest('.camada-voo, .saindo') && c.offsetParent);
    return { altura: Math.round(secao.getBoundingClientRect().height), cortados: cards.filter(cortado).length, cards: cards.length };
  };
  const antes = medir();
  document.querySelector(`.abas-criterio [data-criterio="${para}"]`).click();
  // o React redesenha na microtarefa depois do clique: daqui, ainda antes de qualquer quadro pintado
  await null;
  const animacoes = document.getAnimations();
  for (const a of animacoes) a.pause();
  const quadros = [antes];
  for (let t = 0; t <= 800; t += 20) {
    for (const a of animacoes) a.currentTime = t;
    quadros.push(medir());
  }
  for (const a of animacoes) a.play();
  return quadros;
};

/** A troca de critério entre exibição (sem a faixa) e entrada (com a faixa): nenhum card cortado no voo, e a altura da
    seção vai da de antes à nova sem saltar, nos dois sentidos. */
async function trocaSemCorteNemSalto(navegador, url, conferir) {
  for (const [nome, opcoes] of duasLarguras()) {
    const { ctx, p, erros } = await abrirAAgenda(navegador, url, opcoes);
    try {
      for (const [de, para] of [['exibicao', 'entrada'], ['entrada', 'exibicao']]) {
        const rotulo = (t) => `troca ${de} → ${para}, ${nome}: ${t}`;
        const quadros = await p.evaluate(QUADROS_DA_TROCA, para);
        await p.waitForTimeout(1500);
        const alturas = quadros.map((q) => q.altura);
        const [antes, depois] = [alturas[0], alturas[alturas.length - 1]];
        const total = Math.abs(depois - antes);
        const passo = Math.max(...alturas.slice(1).map((a, i) => Math.abs(a - alturas[i])));
        const cortados = Math.max(...quadros.map((q) => q.cortados));
        conferir(cortados === 0, rotulo(`nenhum card cortado no voo (no pior quadro, ${cortados} de ${Math.max(...quadros.map((q) => q.cards))})`));
        conferir(total > 40 && Math.abs(alturas[1] - antes) <= 2 && passo <= total / 2, rotulo(`a altura vai de ${antes} a ${depois} px sem saltar (aos 0 ms, ${alturas[1]} px; maior passo a cada 20 ms, ${passo} px)`));
      }
      conferir(erros.length === 0, `troca de critério, ${nome}: nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`);
    } finally {
      await ctx.close();
    }
  }
}

/* ---------- O critério da agenda: exibição, entrada ou entrega ---------- */

// a cada quadro, onde está o card que troca de coluna e o resumo
const QUADROS_DO_CRITERIO = () => {
  window.__log = [];
  const f = () => {
    const c = document.querySelector('.secao-trello .sanfona [data-card="agdhoje1"]');
    const r = c?.getBoundingClientRect();
    window.__log.push({ x: r ? Math.round(r.left * 10) / 10 : null, y: r ? Math.round(r.top * 10) / 10 : null, resumo: document.querySelector('.secao-trello-conta').textContent, fantasmas: document.querySelectorAll('.secao-trello .camada-voo > *').length });
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};

/** As abas do critério no computador: o card que sai do dia aberto sai andando (o fantasma esmaece, sem sumir de
    estalo; #379: na sanfona, ele vai para um dia fechado), o resumo muda, a semana por entrada termina hoje, as setas
    do teclado trocam de aba e o critério fica guardado depois de recarregar. */
async function criterio(navegador, url, conferir) {
  for (const reduzido of [false, true]) {
    const rotulo = (t) => `critério${reduzido ? ' (movimento reduzido)' : ''}: ${t}`;
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 }, reducedMotion: reduzido ? 'reduce' : 'no-preference' });
    try {
      await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
      await p.goto(url);
      await p.waitForSelector('.secao-trello .sanfona');
      await p.waitForTimeout(1200);
      await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
      const ativa = () => p.evaluate(() => document.querySelector('.abas-criterio [data-criterio][aria-selected="true"]')?.dataset.criterio);
      // o dia do card na sanfona (o aberto tem o card; o fechado, o minicard só de ver): ", hoje", ", ontem", ", amanhã"
      const colunaDe = async (id) => {
        const dia = await p.evaluate((id) => (document.querySelector(`.secao-trello .sem-data [data-card="${id}"]`) ? 'sem data' : (document.querySelector(`.secao-trello .sanfona [data-card="${id}"]`)?.closest('[data-coluna-dia]')?.dataset.colunaDia ?? null)), id);
        const rel = { [isoMais(0)]: 'hoje', [isoMais(-1)]: 'ontem', [isoMais(1)]: 'amanhã' }[dia];
        return dia === 'sem data' ? dia : `${dia}${rel ? `, ${rel}` : ''}`;
      };
      const resumo = () => p.textContent('.secao-trello-conta');
      conferir((await colunaDe('agdsemdata1')) === 'null' && !(await p.$('.secao-trello .sem-data')), rotulo('por exibição, o card sem data de exibição não aparece'));
      conferir((await ativa()) === 'exibicao' && (await colunaDe('agdhoje1')).endsWith(', hoje'), rotulo('abre por exibição, com o card de hoje em hoje'));
      const resumoExibicao = await resumo();
      conferir(/^\d+ cards/.test(resumoExibicao) && (await p.textContent('.secao-trello-conta .cfg-filtro b')) === '1', rotulo(`o resumo por exibição, com a pílula "prioridades 1" ("${resumoExibicao}")`));

      // por entrega: o card entregue ontem voa de hoje para ontem; o que ainda não saiu fica em hoje, tracejado
      await linhaDoTempoDevagar(ctx, p);
      await p.evaluate(QUADROS_DO_CRITERIO);
      await p.click('.abas-criterio [data-criterio="entrega"]');
      await agendaParada(p);
      const log = await p.evaluate(() => window.__log);
      await linhaDoTempoDevagar(ctx, p, false);
      conferir((await colunaDe('agdhoje1')).endsWith(', ontem'), rotulo('por entrega, o card entregue ontem fica em ontem'));
      conferir(await p.isVisible('.secao-trello .sanfona [data-card="agdhoje3"].a-entregar'), rotulo('por entrega, o que ainda não saiu (sem prazo) fica no dia da exibição, tracejado'));
      // #222: o que tem Produção com prazo fica no dia do prazo (hoje), e não no da exibição (amanhã), tracejado
      conferir((await colunaDe('agdamanha')).endsWith(', hoje') && (await p.isVisible('.secao-trello .sanfona [data-card="agdamanha"].a-entregar')), rotulo('por entrega, o card com prazo fica no dia do prazo, tracejado'));
      // #455: as duas colunas à vista: o card anda de hoje até ontem (para a esquerda), passando pelo meio do caminho
      const xs = [...new Set(log.map((q) => q.x).filter((x) => x !== null))];
      const meio = xs.filter((x) => x < xs[0] - 4 && x > xs[xs.length - 1] + 4).length;
      if (reduzido) conferir(meio === 0 && log.every((q) => q.fantasmas === 0), rotulo(`com o movimento reduzido, o card troca de dia na hora (${xs.join(' → ')})`));
      else conferir(xs[xs.length - 1] < xs[0] - 50 && meio >= 3, rotulo(`o card anda de hoje até a coluna de ontem, sem pular de estalo (${meio} posições no caminho)`));
      const resumoEntrega = await resumo();
      conferir(/entregues? · \d+ a entregar/.test(resumoEntrega) && resumoEntrega !== resumoExibicao, rotulo(`o resumo muda com o critério ("${resumoEntrega}")`));
      const resumos = [...new Set(log.map((q) => q.resumo))];
      if (reduzido) conferir(resumos.length <= 2, rotulo(`com o movimento reduzido, o resumo só troca (${resumos.join(' → ')})`));
      else conferir(resumos.length >= 3, rotulo(`o resumo conta até o novo (${resumos.length} resumos no caminho)`));

      // por entrada: a semana termina hoje, na última coluna; as setas do teclado trocam de aba
      await p.focus('.abas-criterio [data-criterio][aria-selected="true"]');
      await p.keyboard.press('ArrowLeft');
      await p.waitForTimeout(1100);
      const colunas = await p.$$eval('.secao-trello .sanfona-dia[data-coluna-dia]', (cs) => cs.map((c) => c.dataset.colunaDia));
      conferir((await ativa()) === 'entrada' && colunas[6] === isoMais(0) && colunas[5] === isoMais(-1), rotulo('a seta ← leva para entrada, e a semana termina hoje'));
      conferir((await colunaDe('agdhoje3')).endsWith(', hoje') && (await colunaDe('agdhoje2')).endsWith(', ontem') && (await colunaDe('agdmais2a')) === 'sem data', rotulo('por entrada, cada card no dia em que entrou; o que já estava no Trello sem a entrada fica no "sem data"'));
      conferir((await colunaDe('agdsemdata1')) === 'sem data', rotulo('por entrada, o card sem data de exibição continua à mão'));
      conferir(/^\d+ entraram/.test(await resumo()), rotulo(`o resumo por entrada ("${await resumo()}")`));
      conferir(await p.evaluate(() => document.activeElement?.dataset.criterio === 'entrada'), rotulo('o foco vai junto para a aba nova'));

      // o critério fica guardado no navegador
      await p.reload();
      await p.waitForSelector('.secao-trello .sanfona');
      await p.waitForTimeout(800);
      conferir((await ativa()) === 'entrada' && (await colunaDe('agdhoje3')).endsWith(', hoje'), rotulo('depois de recarregar, o critério continua o mesmo'));
      await p.click('.abas-criterio [data-criterio="exibicao"]');
      await p.waitForTimeout(900);
      conferir((await colunaDe('agdhoje1')).endsWith(', hoje'), rotulo('de volta por exibição, o card volta para hoje'));
      conferir(!(await p.$('.secao-trello .sem-data')), rotulo('de volta por exibição, a faixa do "sem data" fecha'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }
}

/* ---------- O filtro das prioridades: a pílula "prioridades N" do topo (#285) ---------- */

// a cada quadro: quantas vagas de card estão no meio do caminho (nem inteiras nem fechadas) e se algum card anima
const QUADROS_DO_FILTRO = () => {
  window.__log = [];
  const laco = (window.__laco = (window.__laco ?? 0) + 1);
  const f = () => {
    if (window.__laco !== laco) return;
    const sec = document.querySelector('.secao-trello');
    window.__log.push({
      saindo: sec.querySelectorAll('.vaga-y.saindo, .vaga-y.entrando').length,
      animando: [...sec.querySelectorAll('[data-card]')].filter((c) => c.getAnimations().length).length,
    });
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};

/** Os cards à vista na agenda (fora dos que estão fechando a vaga e dos fantasmas da troca de critério). */
const cardsAVista = (p) => p.$$eval('.secao-trello [data-card]', (cs) => cs.filter((c) => !c.closest('.saindo, .camada-voo')).map((c) => c.dataset.card).sort());
/** A pílula das prioridades: a mesma `PilulaDeFiltro` (".cfg-filtro") de "sem designer" e "meus cards". */
const botaoDoFiltro = (p) => p.evaluate(() => {
  const b = document.querySelector('.secao-trello-conta .cfg-filtro');
  return b && { pressionado: b.getAttribute('aria-pressed'), nome: b.firstChild?.textContent?.trim(), numero: b.querySelector('b')?.textContent, risco: !!b.querySelector('svg'), botao: b.tagName === 'BUTTON' };
});
/** Nada animou na troca: nenhuma vaga no meio do caminho nem card em movimento, em nenhum quadro. */
const deEstalo = (log) => log.every((q) => q.saindo === 0 && q.animando === 0);

/** O filtro das prioridades no computador (com e sem movimento reduzido) e no celular: a pílula "prioridades N" (a
    mesma das Produções) liga e desliga, mostra só as prioridades de estalo (sem vaga nem deslize, #285), clicar de novo
    traz tudo, o teclado liga e desliga, recarregar volta sem filtro e, quando os dias à vista ficam sem prioridade, o
    número vai a zero e o filtro continua ligado, com o aviso "nenhuma prioridade" e o desligar (#317; com
    CAPTURAS_317=pasta, as capturas do aviso). Os cards fictícios estão em dias contados a partir de hoje: nada aqui
    depende da data em que roda. */
async function filtroDasPrioridades(navegador, url, conferir) {
  const casos = [
    { nome: 'computador', reduzido: false },
    { nome: 'computador', reduzido: true },
    { nome: 'iPhone 13', reduzido: false },
  ];
  for (const { nome, reduzido } of casos) {
    const celular = nome !== 'computador';
    const rotulo = (t) => `filtro das prioridades, ${nome}${reduzido ? ' (movimento reduzido)' : ''}: ${t}`;
    const aberto = celular
      ? await abrirNoCelular(navegador, url, nome)
      : await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 }, reducedMotion: reduzido ? 'reduce' : 'no-preference' });
    const { ctx, p, erros } = aberto;
    try {
      if (!celular) {
        await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
        await p.goto(url);
        await p.waitForSelector('.secao-trello .sanfona');
        await p.waitForTimeout(1200);
      }
      await levarAteAAgenda(p);
      // à vista: o dia aberto da sanfona (hoje) e o "sem data"
      const todos = await cardsAVista(p);
      const b0 = await botaoDoFiltro(p);
      conferir(b0?.botao && b0.pressionado === 'false' && b0.nome === 'prioridades' && b0.numero === '1' && !b0.risco, rotulo(`a pílula "prioridades 1", desligada e sem risco (${JSON.stringify(b0)})`));
      conferir(todos.includes('agdhoje2') && todos.length > 2, rotulo(`abre com todos os cards (${todos.length})`));
      // a etapa do card na bolinha de estado (BolinhaDeEstado, #172), a mesma da Pauta
      const bolinhaDaEtapa = await p.$eval('.secao-trello [data-card="agdhoje2"] .card-semana-etapa', (e) => e.querySelector('.bolinha-estado')?.dataset.estado ?? null);
      conferir(bolinhaDaEtapa === 'aprovacao', rotulo(`a etapa na bolinha de estado compartilhada (${bolinhaDaEtapa})`));

      const resumoAntes = await p.textContent('.secao-trello-conta > span');
      // clicar: só a prioridade fica, de estalo
      await p.evaluate(QUADROS_DO_FILTRO);
      await p.click('.secao-trello-conta .cfg-filtro');
      await p.waitForTimeout(700);
      let log = await p.evaluate(() => window.__log);
      const b1 = await botaoDoFiltro(p);
      conferir(b1.pressionado === 'true' && !b1.risco, rotulo('clicar liga o filtro (aria-pressed), sem risco'));
      conferir(JSON.stringify(await cardsAVista(p)) === JSON.stringify(['agdhoje2']), rotulo(`clicar mostra só a prioridade (${(await cardsAVista(p)).join(', ')})`));
      conferir(deEstalo(log), rotulo('os outros cards saem de estalo: nenhuma vaga fechando nem card deslizando'));
      conferir(!(await p.$('.secao-trello .sem-data')), rotulo('o "sem data" sem prioridade sai'));
      // amanhã, sem prioridade, fica sem cards: a Conta do seletor em zero, invisível, e a caixa do dia sem texto
      conferir(await p.evaluate((d) => getComputedStyle(document.querySelector(`.secao-trello .sanfona-celula[data-dia="${d}"] .prod-conta`)).visibility === 'hidden', isoMais(1)), rotulo('amanhã, sem prioridade, fica com a Conta em zero'));
      // #455: no celular, um dia por vez: escolhe amanhã no seletor e volta para hoje
      await abrirODiaDaAgenda(p, isoMais(1));
      conferir((await diasVazios(p)).some((d) => d.dia === isoMais(1) && !d.aVista && d.lido === 'nenhum card'), rotulo('amanhã, sem prioridade, fica sem texto, vazio para o leitor de tela'));
      await abrirODiaDaAgenda(p, isoMais(0));
      const resumoLigado = await p.textContent('.secao-trello-conta > span');
      conferir(resumoLigado === resumoAntes, rotulo(`o resumo continua contando todos os cards dos dias à vista ("${resumoLigado}")`));

      // clicar de novo: tudo volta, de estalo
      await p.evaluate(QUADROS_DO_FILTRO);
      await p.click('.secao-trello-conta .cfg-filtro');
      await p.waitForTimeout(700);
      log = await p.evaluate(() => window.__log);
      conferir((await botaoDoFiltro(p)).pressionado === 'false', rotulo('clicar de novo desliga o filtro'));
      conferir(JSON.stringify(await cardsAVista(p)) === JSON.stringify(todos), rotulo('clicar de novo traz todos os cards de volta'));
      conferir(deEstalo(log), rotulo('os cards voltam de estalo'));

      // o teclado: o botão recebe o foco, e o espaço e o Enter ligam e desligam
      await p.focus('.secao-trello-conta .cfg-filtro');
      await p.keyboard.press('Space');
      await p.waitForTimeout(300);
      const comEspaco = (await botaoDoFiltro(p)).pressionado;
      await p.keyboard.press('Enter');
      await p.waitForTimeout(300);
      conferir(comEspaco === 'true' && (await botaoDoFiltro(p)).pressionado === 'false', rotulo('o espaço liga e o Enter desliga, pelo teclado'));

      // os dias à vista ficam sem prioridade: o número vai a zero e o filtro continua ligado (#317), com o aviso
      // "nenhuma prioridade" e o desligar, que mostra tudo de novo na hora
      await p.click('.secao-trello-conta .cfg-filtro');
      await p.waitForTimeout(300);
      // #379: a pílula conta a semana em todos os aparelhos; a próxima semana não tem prioridade
      await p.click('.secao-trello button[aria-label="Próxima semana"]');
      await p.waitForTimeout(1500);
      const b3 = await botaoDoFiltro(p);
      const aviso = await p.evaluate(() => document.querySelector('.secao-trello .nada-no-filtro')?.textContent ?? null);
      conferir(b3?.numero === '0' && b3.pressionado === 'true' && aviso === 'nenhuma prioridade · desligar o filtro', rotulo(`sem prioridade à vista, o filtro continua ligado, com o aviso (${JSON.stringify({ b3, aviso })})`));
      conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), rotulo('com o aviso, a página não rola para o lado'));
      if (CAPTURAS_317) {
        mkdirSync(CAPTURAS_317, { recursive: true });
        for (const tema of esquemasDaRodada()) {
          await p.emulateMedia({ colorScheme: tema });
          await p.waitForTimeout(300);
          await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
          await p.screenshot({ path: `${CAPTURAS_317}/depois-fila-${celular ? 'celular' : 'computador'}-${tema === 'dark' ? 'escuro' : 'claro'}-prioridades${reduzido ? '-reduzido' : ''}.png` });
        }
        await p.emulateMedia({ colorScheme: 'light' });
      }
      if (celular) await p.tap('.secao-trello .nada-no-filtro button');
      else await p.click('.secao-trello .nada-no-filtro button');
      await p.waitForTimeout(600);
      // o card de daqui a 8 dias volta a contar no dia dele (a Conta do cabeçalho, ou da célula do seletor)
      const longe = await p.evaluate((d) => document.querySelector(`.secao-trello .sanfona-celula[data-dia="${d}"] .prod-conta`)?.textContent ?? null, isoMais(8));
      conferir((await botaoDoFiltro(p))?.pressionado === 'false' && !(await p.$('.secao-trello .nada-no-filtro')) && longe === '1', rotulo(`o desligar do aviso desliga o filtro e mostra tudo de novo (o dia de daqui a 8 dias com ${longe})`));
      if (celular) await p.tap('.voltar-hoje');
      else await p.click('.secao-trello .voltar-hoje');
      await p.waitForTimeout(1500);
      conferir((await botaoDoFiltro(p))?.pressionado === 'false' && JSON.stringify(await cardsAVista(p)) === JSON.stringify(todos), rotulo('de volta em hoje, o filtro continua desligado, com todos os cards'));

      // recarregar volta sem filtro
      await p.click('.secao-trello-conta .cfg-filtro');
      await p.waitForTimeout(300);
      await p.reload();
      await p.waitForSelector('.secao-trello .sanfona');
      await p.waitForTimeout(1200);
      conferir((await botaoDoFiltro(p))?.pressionado === 'false' && JSON.stringify(await cardsAVista(p)) === JSON.stringify(todos), rotulo('recarregar volta sem o filtro, com todos os cards'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }
}

/* ---------- O card resumido da Agenda (#241): o card universal reduzido ---------- */

const CAPTURAS = process.env.CAPTURAS || '';
const CAPTURAS_SUFIXO = process.env.CAPTURAS_SUFIXO || '';
/** A Produção do card das cinco artes (direto no SQLite): o "abrir o card completo" abre o card universal dela. */
const PRODUCAO_DO_RESUMO = 'prod-e2e-resumo';
// o andamento do card resumido (pela rota): o das cinco artes com a Produção e dois designers, o de amanhã com o prazo
// daqui a dois dias e o produzindo de hoje com o prazo de ontem (atrasou)
const ANDAMENTO_DO_RESUMO = {
  ...ANDAMENTO,
  agdhoje2: { ...ANDAMENTO.agdhoje2, designers: ['Bia Arte', 'Caio Traço'], producao: PRODUCAO_DO_RESUMO },
  agdamanha: { ...ANDAMENTO.agdamanha, prazo: instante(2, 15) },
  agdhoje3: { ...ANDAMENTO.agdhoje3, prazo: instante(-1, 15) },
};

/** #455: o andamento do resumo com o card da Produção do agdhoje2, como o servidor manda (o card compacto da coluna): o
    card lido da tela das Produções do servidor de teste, o mesmo `CardDaProducao`. */
async function andamentoComOCard(r) {
  const tela = await (await r.fetch({ url: new URL('/api/producoes/por-praca', r.request().url()).href, method: 'GET' })).json();
  const achar = (x) => (Array.isArray(x) ? x.map(achar).find(Boolean) : x && typeof x === 'object' ? (x.id === PRODUCAO_DO_RESUMO && 'claquete' in x ? x : Object.values(x).map(achar).find(Boolean)) : null);
  const card = achar(tela);
  return { ...ANDAMENTO_DO_RESUMO, agdhoje2: { ...ANDAMENTO_DO_RESUMO.agdhoje2, ...(card ? { card } : {}) } };
}

/** A rota do andamento do resumo: a página que fecha com o pedido no caminho já descartou a resposta. */
async function responderComOCard(r) {
  try {
    await r.fulfill({ json: await andamentoComOCard(r) });
  } catch (e) {
    if (!/disposed|closed/i.test(String(e))) throw e;
  }
}

/** A Produção do card resumido e quem revisou cada roteiro: a Lia (quem olha: "rev. você") e o Jean. */
function prepararOResumo(db) {
  const agora = new Date().toISOString();
  // #455: a atração e a prioridade ALTA da Produção (o card compacto da coluna mostra as dela)
  db.prepare('INSERT OR IGNORE INTO producoes (id, claquete, praca, etapa, entrada_em, criada_em, atualizada_em, atracao, prioridade, roteiro_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(PRODUCAO_DO_RESUMO, `CHAMADA_SERIE_${diaMais(0).getDate()}/${diaMais(0).getMonth() + 1}`, 'RJ', 'produzindo', instante(-1, 11), agora, agora, 'Série Fictícia', 'ALTA', 'agdhoje2');
  db.prepare('UPDATE roteiros SET revisado_email = ?, revisado_nome = ? WHERE id = ?').run('lia.moraes@exemplo.com', 'Lia Moraes', 'agdhoje1');
  db.prepare('UPDATE roteiros SET revisado_email = ?, revisado_nome = ? WHERE id = ?').run('jean.bastos@exemplo.com', 'Jean Bastos', 'agdhoje2');
  // #336: o redator do agdhoje2 com um nome longo de propósito (o card resumido mostra o curto)
  const { meta: m } = db.prepare('SELECT meta FROM roteiros WHERE id = ?').get('agdhoje2');
  db.prepare('UPDATE roteiros SET meta = ? WHERE id = ?').run(JSON.stringify({ ...JSON.parse(m), redator: 'Maximiliano Albuquerque de Souza Bragança' }), 'agdhoje2');
}

/**
 * O card resumido da Agenda (#241, a alternativa C do protótipo): o card universal reduzido, no computador e no celular,
 * claro e escuro. Em cima, o estado e a prioridade; a claquete e, logo depois, a rubrica de quem revisou ("rev. você"
 * quando foi quem olha); na linha da praça, quando entrou e quando foi entregue (o que não saiu não diz "entregue": com
 * prazo, o prazo e quantos dias faltam, ou "atrasou"). As pessoas em três seções, no plural só com mais de uma, o
 * Redator com o "Ver o roteiro"; o balão da pessoa; o Trello; o ícone de expandir, que abre o texto no hover e alarga o
 * card no lugar até o card completo da Produção. Nada de unha.
 */
async function cardResumido(navegador, url, conferir) {
  const casos = [
    { nome: 'computador', tema: 'light' },
    { nome: 'computador', tema: 'dark' },
    { nome: 'iPhone 13', tema: 'light' },
    { nome: 'iPhone 13', tema: 'dark' },
  ];
  for (const { nome, tema } of casos) {
    const celular = nome !== 'computador';
    const sufixo = `${celular ? 'celular' : 'computador'}-${tema === 'dark' ? 'escuro' : 'claro'}`;
    const rotulo = (t) => `card resumido, ${nome}, ${tema === 'dark' ? 'escuro' : 'claro'}: ${t}`;
    const opcoes = { colorScheme: tema, ...(CAPTURAS ? { deviceScaleFactor: 2 } : {}) };
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { ...(celular ? aparelho(nome) : { viewport: { width: 1440, height: 900 } }), ...opcoes });
    try {
      await ctx.route('**/api/andamento', responderComOCard);
      await p.goto(url);
      await p.waitForSelector('.secao-trello .sanfona');
      await p.waitForTimeout(1200);
      await levarAteAAgenda(p);
      const card = (id) => p.locator(`.secao-trello .sanfona [data-card="${id}"]`);
      const resumo = p.locator('.card-aberto .cr');
      // #455: o card com Produção é o card compacto das Produções (a mesma peça): o título da Produção numa linha,
      // cortado no fim (o inteiro no title), a atração embaixo, o grifo da prioridade dela e a bolinha da etapa no fim;
      // nada passa da coluna. O sem Produção segue no minicard
      if (!(await card('agdhoje2').count())) await abrirODiaDaAgenda(p, diaDoCard('agdhoje2'));
      const compacto = card('agdhoje2').locator('.prod-card.uma');
      await compacto.waitFor({ timeout: 5000 });
      conferir((await card('agdhoje2').locator('.card-semana-abrir').count()) === 0, rotulo('com Produção, o card compacto das Produções no lugar do minicard'));
      conferir((await card('agdhoje1').locator('.card-semana-abrir').count()) === 1 && (await card('agdhoje1').locator('.prod-card').count()) === 0, rotulo('sem Produção, o minicard de sempre'));
      conferir((await compacto.locator('.prod-atracao').innerText()).trim() === 'Série Fictícia', rotulo(`a atração da Produção embaixo do título (${(await compacto.locator('.prod-atracao').innerText()).trim()})`));
      const titulo1 = await compacto.locator('.prod-claquete').evaluate((e) => ({ ws: getComputedStyle(e.querySelector('.prod-claquete-texto') ?? e).whiteSpace, title: e.getAttribute('data-dica') ?? '', classe: e.className }));
      conferir(!titulo1.classe.includes('numa-linha') && titulo1.title.startsWith('CHAMADA_SERIE_'), rotulo(`o título quebra, o inteiro no title (${JSON.stringify(titulo1)})`));
      conferir((await compacto.locator('.grifo-prioridade[data-prioridade="com"]').count()) === 1, rotulo('a prioridade ALTA da Produção no grifo do card'));
      conferir((await compacto.locator('.bolinha-estado.card-semana-sinal').count()) === 1 && (await compacto.locator('.bolinha-estado.card-semana-sinal').isVisible()), rotulo('a bolinha da etapa da Agenda à vista, no fim do card'));
      const sobra = await card('agdhoje2').evaluate((e) => { const col = e.closest('.sanfona-rolo, .agenda-dia-aberto') ?? e.parentElement; const r = e.getBoundingClientRect(); const c = col.getBoundingClientRect(); return [...e.querySelectorAll('*')].filter((x) => x.getBoundingClientRect().width > 0 && getComputedStyle(x).overflow === 'visible' && !x.closest('.prod-claquete, .prod-atracao')).some((x) => x.getBoundingClientRect().right > c.right + 0.5) || r.right > c.right + 0.5; });
      conferir(!sobra, rotulo('o card compacto não passa da coluna'));
      if (CAPTURAS) await card('agdhoje2').screenshot({ path: `${CAPTURAS}/00-compacto-${sufixo}.png` });
      const tocar = async (l) => (celular ? l.tap() : l.click());
      const abrirCard = async (id) => {
        if (await p.locator('.card-aberto').count()) {
          await p.keyboard.press('Escape');
          await p.locator('.card-aberto-camada').waitFor({ state: 'detached', timeout: 5000 });
        }
        // o card de outro dia (no celular, um dia por vez): mostra o dia antes
        if (!(await card(id).count())) await abrirODiaDaAgenda(p, diaDoCard(id));
        const b = card(id).locator('.card-semana-abrir');
        await b.scrollIntoViewIfNeeded();
        await tocar(b);
        await resumo.waitFor({ timeout: 5000 });
        await p.waitForTimeout(700);
      };
      const texto = async (sel) => (await resumo.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
      const titulos = () => resumo.locator('.cu-secao .cu-rotulo h3').allInnerTexts();

      // o entregue, revisado por quem olha
      await abrirCard('agdhoje1');
      conferir((await texto('.cu-sobre')).toLowerCase().startsWith('entregue'), rotulo(`o estado em cima, com a bolinha (${await texto('.cu-sobre')})`));
      conferir((await resumo.locator('.cu-sobre .bolinha-estado.entregue').count()) === 1, rotulo('a bolinha da etapa'));
      conferir((await texto('.cr-rubrica')) === 'rev. você', rotulo(`quem revisou foi quem olha: "rev. você" (${await texto('.cr-rubrica')})`));
      // os pedaços da linha (o "·" entre eles é do CSS)
      const pedacos = async () => (await resumo.locator('.cu-linha > *').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim()).join(' · ');
      const linha = await pedacos();
      conferir(/^RJ · entrou \S+ \d+\/\d+ · \d+h\d* · entregue \S+ \d+\/\d+ · \d+h\d*$/.test(linha), rotulo(`a praça, quando entrou e quando foi entregue (${linha})`));
      conferir(JSON.stringify((await titulos()).map((t) => t.toLowerCase())) === JSON.stringify(['redator', 'editor', 'designer']), rotulo(`três seções, uma por papel, no singular (${(await titulos()).join(', ')})`));
      conferir((await resumo.locator('.cu-secao[data-secao="roteiro"]').count()) === 0, rotulo('sem a seção Roteiro à parte'));
      const redator = resumo.locator('.cu-secao[data-secao="redatores"]');
      conferir((await redator.locator('.cu-pessoa').count()) === 1 && (await redator.getByRole('button', { name: 'Ver o roteiro' }).count()) === 1, rotulo('o Redator leva a pessoa e o "Ver o roteiro"'));
      conferir((await resumo.locator('.cu-pessoa').count()) === 3, rotulo('o redator não aparece duas vezes: três pessoas, uma por seção'));
      // #336: o nome curto do app ao lado da bolinha (o inteiro no title e no balão)
      conferir((await resumo.locator('.cu-pessoa .cu-nome').first().innerText()).trim() === 'Redator', rotulo(`o nome curto ao lado da bolinha (${(await resumo.locator('.cu-pessoa .cu-nome').first().innerText()).trim()})`));
      conferir((await resumo.locator('.cu-pessoa').first().getAttribute('data-dica')) === 'Redator Fictício', rotulo('o nome inteiro no title'));
      // #336: a rubrica é texto de apoio, no tamanho e na cor da linha da praça e das datas
      const estilo = (sel) => resumo.locator(sel).first().evaluate((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).color].join(' '));
      conferir((await estilo('.cr-rubrica')) === (await estilo('.cu-linha')), rotulo(`a rubrica no tamanho e na cor da linha de apoio (${await estilo('.cr-rubrica')} / ${await estilo('.cu-linha')})`));
      // a rubrica na letra do texto, reta (#262: sem a letra à mão)
      conferir((await resumo.locator('.cr-rubrica').evaluate((e) => getComputedStyle(e).fontFamily)).includes('Inter'), rotulo('a rubrica na Inter'));
      conferir((await letraAMao(p)).length === 0 && (await textosInclinados(p)).length === 0, rotulo(`sem a letra à mão e sem texto torto (${[...(await letraAMao(p)), ...(await textosInclinados(p))].join(', ')})`));
      conferir(!(await texto('.cu-titulo-linha')).includes('?'), rotulo('a claquete sem o "?"'));
      // nada de unha
      const unha = await resumo.evaluate((e) => [e, ...e.querySelectorAll('*')].some((x) => parseFloat(getComputedStyle(x).borderLeftWidth) > 1 || /inset/.test(getComputedStyle(x).boxShadow)));
      conferir(!unha, rotulo('nada de unha'));
      conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), rotulo('a página não rola para o lado'));
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/01-entregue-${sufixo}.png` });
      // sem Produção, o expandir também está lá: o card universal com o que houver
      await tocar(resumo.getByRole('button', { name: 'Abrir o card completo' }));
      const completo = p.locator('.card-aberto .cr-completo');
      await completo.waitFor({ timeout: 5000 });
      await p.waitForTimeout(700);
      const secoes = await completo.locator('.cu-secao[data-secao]').evaluateAll((ss) => ss.map((x) => x.dataset.secao));
      conferir(['artes', 'tempo', 'roteiro', 'caminhos'].every((x) => secoes.includes(x)), rotulo(`sem Produção, o completo traz as artes, a linha do tempo, o roteiro e os caminhos (${secoes.join(', ')})`));
      conferir((await completo.locator('.cu-artes .pa-arte').count()) > 0 || (await completo.locator('[data-secao="artes"] .vazio-a-mao').count()) === 1, rotulo('as artes do roteiro'));
      // #294: o roteiro sem atração e sem caminho digitado: os campos dos caminhos vazios, nada montado pela metade
      conferir((await completo.locator('.caminhos-do-card').count()) === 1 && (await completo.locator('.caminhos-do-card .cdc-caminho:not([data-vazio]), .caminhos-do-card .cdc-falta').count()) === 0 && (await completo.locator('.caminhos-do-card .cdc-caminho[data-vazio]').count()) >= 2, rotulo('sem atração, os campos dos caminhos vazios'));
      conferir((await completo.locator('.cu-pessoa').count()) === 3, rotulo('as pessoas por papel'));
      if (!celular) conferir((await p.locator('.card-aberto').boundingBox()).width > 900, rotulo('o card se alarga até o completo'));
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/01b-completo-sem-producao-${sufixo}.png` });
      // os caminhos quebram nos separadores e nunca passam da borda do cartão; só o rótulo, o caminho e o copiar
      const vaza = await completo.locator('.cda-caminho').evaluateAll((cs) => cs.some((c) => { const r = c.getBoundingClientRect(); return [...c.querySelectorAll('.cdc-linha .cdc-parte')].some((x) => x.getBoundingClientRect().right > r.right + 0.5); }));
      conferir(!vaza, rotulo('nenhum caminho passa da borda do cartão'));
      conferir((await completo.locator('.caminhos-do-card .cda-dica').count()) === 0, rotulo('os caminhos sem o texto de ajuda'));
      // o encolher: o mesmo lugar, "Voltar ao resumo", e o card volta à largura do resumo
      await tocar(completo.getByRole('button', { name: 'Voltar ao resumo' }));
      await p.locator('.card-aberto .cr:not(.cr-completo)').waitFor({ timeout: 5000 });
      await p.waitForTimeout(600);
      if (!celular) conferir(Math.abs((await p.locator('.card-aberto').boundingBox()).width - 600) < 2, rotulo('"Voltar ao resumo" encolhe o card'));
      else conferir(true, rotulo('"Voltar ao resumo" volta ao resumo'));

      // #455: o das cinco artes, com a Produção: o clique abre direto o card completo dela (a ProducaoAberta, o mesmo das
      // Produções), sem o resumido e sem o "Voltar ao resumo"
      if (await p.locator('.card-aberto').count()) {
        await p.keyboard.press('Escape');
        await p.locator('.card-aberto-camada').waitFor({ state: 'detached', timeout: 5000 });
      }
      if (!(await card('agdhoje2').count())) await abrirODiaDaAgenda(p, diaDoCard('agdhoje2'));
      const b2 = card('agdhoje2').locator('.prod-card');
      await b2.scrollIntoViewIfNeeded();
      await tocar(b2);
      await p.locator('.card-aberto .cu-corpo-do-card').waitFor({ timeout: 5000 });
      await p.waitForTimeout(700);
      conferir((await p.locator('.card-aberto').count()) === 1 && (await p.locator('.card-aberto .cr').count()) === 0, rotulo('com a Produção, o clique abre direto o card completo, sem o resumido'));
      conferir((await p.locator('.card-aberto').getByRole('button', { name: 'Voltar ao resumo' }).count()) === 0, rotulo('sem o "Voltar ao resumo"'));
      if (!celular) conferir((await p.locator('.card-aberto').boundingBox()).width > 900, rotulo(`o card completo na largura dele (${Math.round((await p.locator('.card-aberto').boundingBox()).width)}px)`));
      // #254: o título só quebra quando não cabe (as linhas do texto, e a largura que ele pediria numa linha só)
      const titulo = await p.locator('.card-aberto .cu-titulo').evaluate((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        const linhas = new Set([...r.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top))).size;
        const solto = e.cloneNode(true);
        Object.assign(solto.style, { position: 'absolute', visibility: 'hidden', whiteSpace: 'nowrap', width: 'max-content' });
        e.parentElement.appendChild(solto);
        const pede = solto.getBoundingClientRect().width;
        solto.remove();
        return { linhas, pede: Math.round(pede), cabe: Math.round(e.closest('.cu-cabeca').getBoundingClientRect().width), texto: e.textContent };
      });
      conferir(titulo.linhas === 1 || titulo.pede > titulo.cabe, rotulo(`o título só quebra quando não cabe (${JSON.stringify(titulo)})`));
      const cantos = await rolagemNosCantos(p);
      conferir(cantos.length === 0, rotulo(`o card completo: a barra fora dos cantos (${cantos.join(', ')})`));
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/04-card-completo-${sufixo}.png` });
      await p.keyboard.press('Escape');
      await p.locator('.card-aberto-camada').waitFor({ state: 'detached', timeout: 5000 });
      conferir(true, rotulo('o Esc fecha o card completo'));

      // o de amanhã: não saiu, com o prazo daqui a dois dias
      await abrirCard('agdamanha');
      const comPrazo = await pedacos();
      conferir(!/entregue/.test(comPrazo) && /prazo \S+ \d+\/\d+ · \d+h\d* · faltam 2 dias$/.test(comPrazo), rotulo(`some o "entregue"; o prazo e quantos dias faltam (${comPrazo})`));
      if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/05-prazo-${sufixo}.png` });
      // o de hoje, com o prazo de ontem: atrasou, em vermelho
      await abrirCard('agdhoje3');
      const atrasado = resumo.locator('.cr-prazo');
      conferir((await atrasado.innerText()).trim().endsWith('atrasou') && (await atrasado.getAttribute('class')).includes('passou'), rotulo(`o prazo que passou: "atrasou" (${(await atrasado.innerText()).trim()})`));
      conferir((await resumo.locator('.cu-secao[data-secao="designers"] .vazio-a-mao').innerText()).trim() === 'sem designer', rotulo('sem designer, a falta à mão'));
      if (CAPTURAS) await p.locator('.card-aberto').screenshot({ path: `${CAPTURAS}/06-atrasou-${sufixo}.png` });

      // o "Ver o roteiro" abre o roteiro
      if (!celular && tema === 'light') {
        await abrirCard('agdhoje1');
        await resumo.getByRole('button', { name: 'Ver o roteiro' }).click();
        const foi = await p.waitForFunction(() => !document.querySelector('.card-aberto') && /agdhoje1/.test(location.hash), null, { timeout: 5000 }).then(() => true, () => false);
        conferir(foi, rotulo('o "Ver o roteiro" abre o roteiro'));
      }
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }
}

/**
 * O apelido da claquete e as versões que ela sabe no card da agenda (#120, #121, #152, #156), no iPhone. O código das
 * versões é um sufixo colado no fim do nome, uma vez só ("CHAMADA_CODIGO_27/11 (AH)"), com a dica; nunca uma etiqueta
 * embaixo. A claquete sem código fica com as versões lidas do roteiro ("hoje", a arte "HOJE, 21H" que só este roteiro
 * tem). A versão do roteiro (#156): o card aberto diz sempre ("V1" sem versão nova); a claquete só da V2 em diante. "dar
 * as versões" está escondido (#156): o card aberto não tem a seção das versões. No toque, o lápis fica sempre à vista no
 * card aberto e dá o apelido, que volta ao original. "Mostrar o código das versões" desligado no menu do perfil: só o
 * nome; ligado de novo, o código volta.
 */
async function apelidoNaAgenda(navegador, url, api, conferir) {
  const rotulo = (t) => `apelido no card da agenda, iPhone 13: ${t}`;
  const d = diaMais(0);
  const claquete = `CHAMADA_SERIE_${d.getDate()}/${d.getMonth() + 1}`;
  const comCodigo = `CHAMADA_CODIGO_${d.getDate()}/${d.getMonth() + 1}`;
  const comArte = { type: 'doc', content: [...doc.content, { type: 'paragraph', content: [{ type: 'text', text: 'HOJE, 21H', marks: [{ type: 'arte', attrs: { id: 'h1' } }] }] }] };
  const agora = new Date().toISOString();
  await fetch(`${api}/roteiros/agdhoje2`, { method: 'PUT', headers: cabecalhos, body: JSON.stringify({ roteiro: { id: 'agdhoje2', meta: meta(claquete, isoLocal(d), 'RJ'), doc: comArte, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 5 }) });
  // #121, #334: o roteiro sem versão nas artes mostra o código da planilha (ela vale sobre o do nome); #156: ele é a versão 2
  await fetch(`${api}/roteiros/agdhoje4`, { method: 'PUT', headers: cabecalhos, body: JSON.stringify({ roteiro: { id: 'agdhoje4', meta: meta(`${comCodigo} (ah)`, isoLocal(d), 'RJ', { versao: 2 }), doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 1 }) });
  await fetch(`${api}/roteiros/agdhoje4/trello`, { method: 'POST', headers: cabecalhos, body: JSON.stringify({ jaEsta: { card: 'agdhoje4' } }) });
  // a planilha vale sobre o "(ah)" do nome; a planilha da edição escreve a claquete com "(AH)"
  const pauta = [{ chave: `CHAMADA CODIGO ${d.getDate()} ${d.getMonth() + 1}`, editor: 'Bruno Teixeira', claquete: `${comCodigo} (AH)` }];
  const { ctx, p, erros } = await abrirNoCelular(navegador, url, 'iPhone 13', { pauta });
  const foto = async (nome) => {
    if (!CAPTURAS_SUFIXO) return;
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${CAPTURAS_SUFIXO}/${nome}.png` });
  };
  try {
    await levarAteAAgenda(p);
    const card = p.locator('.secao-trello .sanfona [data-card="agdhoje2"]');
    const doCodigo = p.locator('.secao-trello .sanfona [data-card="agdhoje4"]');
    const nomeDe = async (c) => (await c.locator('.card-semana-claquete').innerText()).replace(/\s+/g, ' ').trim();
    const nome = () => nomeDe(card);
    // #171: o card abre no centro (CardAberto); a versão se lê no card aberto
    const ficha = p.locator('.card-aberto .cr');
    // #241: a letra e a versão na pastilha do título, como no card universal (só a partir da V2 ou de uma letra)
    const versaoAberta = async () => ((await ficha.locator('.cu-versao').count()) ? (await ficha.locator('.cu-versao').textContent()).trim() : '');
    const fecharFicha = async () => {
      await p.keyboard.press('Escape');
      await ficha.waitFor({ state: 'detached', timeout: 5000 });
    };
    const versaoNaFicha = async (c) => {
      await c.locator('.card-semana-abrir').tap();
      await ficha.waitFor({ timeout: 5000 });
      const v = await versaoAberta();
      await fecharFicha();
      return v;
    };
    await card.waitFor({ state: 'visible', timeout: 5000 });
    // #152: o código no fim do nome, uma vez só, no padrão; nenhuma etiqueta embaixo; #156: a V1 não aparece no nome
    conferir((await nome()) === `RIO ${claquete} (H)`, rotulo(`a claquete sem código fica com a versão do roteiro, no fim do nome, sem a V1 (${await nome()})`));
    conferir((await p.locator('.codigo-versoes, .versoes-do-card').count()) === 0, rotulo('nenhuma etiqueta separada embaixo do nome'));
    conferir(!/o roteiro diz|a planilha diz/.test(await card.innerText()), rotulo('nenhum aviso de versão no card (#406)'));
    if (await doCodigo.count()) {
      conferir((await nomeDe(doCodigo)) === `RIO ${comCodigo} (AH) V2`, rotulo(`o código da planilha no padrão, uma vez só, e a V2 no fim (${await nomeDe(doCodigo)})`));
      conferir((await doCodigo.locator('.sufixo-versoes').getAttribute('data-dica')) === 'amanhã e hoje, da planilha da edição', rotulo('a dica diz o que quer dizer e de onde veio'));
      conferir((await versaoNaFicha(doCodigo)) === 'V2', rotulo('o card aberto da V2 diz V2'));
    } else conferir(false, rotulo('o card do código da claquete está na agenda'));
    await card.scrollIntoViewIfNeeded();
    await foto('agenda-ligada');
    if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/agenda-versoes-celular.png` });
    // fechado, o lápis do toque não está à vista
    conferir(!(await card.locator('.card-lapis').isVisible()), rotulo('o card fechado sem o lápis (o lápis fica no card aberto)'));
    await card.locator('.card-semana-abrir').tap();
    await ficha.waitFor({ timeout: 5000 });
    await p.waitForTimeout(900);
    // #241: a V1 não aparece no título, como no card universal; "dar as versões" escondido; sem o link de texto
    conferir((await versaoAberta()) === '', rotulo(`a V1 sem a pastilha da versão (${await versaoAberta()})`));
    conferir((await ficha.locator('.cu-original').count()) === 0, rotulo('sem apelido, o card aberto não tem a linha da claquete original'));
    conferir((await ficha.getByRole('button', { name: /dar as versões|Editar as versões|^dar um apelido$/ }).count()) === 0, rotulo('nem "dar as versões" nem o link "dar um apelido"'));
    // #241: o apelido se dá no título do card aberto, como no card universal (o toque no título abre o campo)
    const titulo = ficha.locator('button.cu-titulo');
    conferir((await titulo.getAttribute('data-dica')) === null, rotulo('o título do card aberto dá o apelido, sem dica que ensina o óbvio'));
    await titulo.tap();
    const campo = ficha.getByRole('textbox', { name: 'Apelido da claquete' });
    await campo.waitFor({ state: 'visible', timeout: 5000 });
    conferir((await campo.inputValue()) === claquete, rotulo('o campo abre com a claquete'));
    await campo.fill('SÉRIE FICTÍCIA, O FINAL');
    await campo.press('Enter');
    const apelido = ficha.locator('.cu-original');
    await apelido.waitFor({ state: 'visible', timeout: 5000 });
    conferir((await nome()) === 'RIO SÉRIE FICTÍCIA, O FINAL (H)', rotulo(`o apelido no lugar da claquete, com o código no fim (${await nome()})`));
    conferir((await card.locator('.card-semana-claquete').getAttribute('data-dica')) === `Claquete: ${claquete}`, rotulo('a claquete original aparece ao passar o mouse'));
    conferir((await titulo.getAttribute('data-dica')).startsWith('Claquete: '), rotulo('com apelido, o título edita e diz a claquete original'));
    conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), rotulo('a página não rola para o lado'));
    if (CAPTURAS) await p.locator('.card-aberto').screenshot({ path: `${CAPTURAS}/agenda-apelido-celular.png` });
    await apelido.getByRole('button', { name: 'voltar ao original' }).tap();
    await ficha.locator('.cu-original').waitFor({ state: 'detached', timeout: 5000 });
    conferir(!(await nome()).includes('FINAL') && (await nome()).includes('SERIE'), rotulo(`"voltar ao original" devolve a claquete (${await nome()})`));
    await fecharFicha();
    // "Mostrar o código das versões" desligado nas Preferências: só o nome, em todos os cards (a V2 fica)
    await mostrarOCodigo(p, false);
    conferir((await nome()) === `RIO ${claquete}` && (await nomeDe(doCodigo)) === `RIO ${comCodigo} V2`, rotulo(`desligado: só o nome e a versão do roteiro (${await nomeDe(doCodigo)})`));
    conferir((await p.locator('.secao-trello .sufixo-versoes').count()) === 0, rotulo('desligado: nenhum código na agenda'));
    await doCodigo.scrollIntoViewIfNeeded();
    await foto('agenda-desligada');
    await mostrarOCodigo(p, true);
    conferir((await nomeDe(doCodigo)) === `RIO ${comCodigo} (AH) V2`, rotulo('ligado de novo: o código volta'));
    conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
  } finally {
    await ctx.close();
  }
}

/**
 * O apelido pelo clique direito no computador (#156); o minicard não tem mais o lápis (#336): editar a claquete fica no
 * card resumido (o clique no título). O clique direito abre o menu do card com "Dar um apelido", que abre o card no
 * campo do apelido (Esc cancela); com o apelido, o menu diz "Editar o apelido". Nada de "unha" no card nem no menu.
 */
async function apelidoPeloLapis(navegador, url, conferir) {
  const rotulo = (t) => `apelido no minicard, computador: ${t}`;
  const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 } });
  try {
    await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
    await p.goto(url);
    await p.waitForSelector('.secao-trello .sanfona');
    await p.waitForTimeout(900);
    // o card de amanhã, na coluna dele
    await abrirODiaDaAgenda(p, isoMais(1));
    const card = p.locator('.secao-trello .sanfona [data-card="agdamanha"]');
    await card.scrollIntoViewIfNeeded();
    // #336: com o mouse em cima, o minicard não mostra botão de editar a claquete
    await card.locator('.card-semana-claquete').hover();
    await p.waitForTimeout(250);
    conferir((await card.getByRole('button', { name: /apelido/i }).count()) === 0 && (await card.locator('.card-lapis').count()) === 0, rotulo('o minicard sem o botão de editar a claquete'));
    const ficha = p.locator('.card-aberto .cr');
    const fecharFicha = async () => {
      await p.keyboard.press('Escape');
      await ficha.waitFor({ state: 'detached', timeout: 5000 });
    };
    const campo = ficha.getByRole('textbox', { name: 'Apelido da claquete' });
    // a edição continua no card resumido: o clique no título abre o campo (Esc cancela sem fechar o card)
    await card.locator('.card-semana-abrir').click();
    await ficha.waitFor({ timeout: 5000 });
    await ficha.locator('button.cu-titulo').click();
    await campo.waitFor({ state: 'visible', timeout: 5000 });
    conferir(await campo.evaluate((e) => e === document.activeElement), rotulo('no card resumido, o título abre o campo do apelido com o foco'));
    await p.keyboard.press('Escape');
    await campo.waitFor({ state: 'detached', timeout: 5000 });
    conferir((await p.getByRole('dialog').count()) === 1, rotulo('o Esc do campo não fecha o card'));
    await fecharFicha();
    // o clique direito: o menu do card com "Dar um apelido" (#379: no canto do card, fora do texto da claquete, que é do
    // grifo da prioridade e tem o menu dele)
    await card.locator('.card-semana-abrir').click({ button: 'right', position: { x: 3, y: 3 } });
    const menu = p.getByRole('menu', { name: /^O card / });
    await menu.waitFor({ timeout: 5000 });
    conferir(JSON.stringify(await menu.getByRole('menuitem').allInnerTexts()) === JSON.stringify(['Dar um apelido']), rotulo('o menu do clique direito com "Dar um apelido"'));
    const semUnha = async (l) => l.evaluate((e) => ['borderLeftWidth', 'boxShadow'].map((k) => getComputedStyle(e)[k]).join(' '));
    conferir(/^0px/.test(await semUnha(menu)) && /^1px/.test(await semUnha(card)), rotulo('nada de unha no menu nem no card'));
    await p.keyboard.press('Escape');
    await menu.waitFor({ state: 'detached', timeout: 5000 });
    await card.locator('.card-semana-abrir').click({ button: 'right', position: { x: 3, y: 3 } });
    await menu.getByRole('menuitem', { name: 'Dar um apelido' }).click();
    await campo.waitFor({ state: 'visible', timeout: 5000 });
    await campo.fill('REALITY FICTÍCIO, A ESTREIA');
    await campo.press('Enter');
    await ficha.locator('.cu-original').waitFor({ state: 'visible', timeout: 5000 });
    conferir((await card.locator('.card-semana-claquete').innerText()).includes('REALITY FICTÍCIO, A ESTREIA'), rotulo('o apelido pelo menu no lugar da claquete'));
    await fecharFicha();
    await card.locator('.card-semana-abrir').click({ button: 'right', position: { x: 3, y: 3 } });
    // o menu abre depois do clique: lê os itens só com ele à vista. Quando a prioridade pode mudar (#247, na rodada
    // inteira), o clique direito no título abre o menu da prioridade, que também traz o apelido por último
    const menuAberto = p.getByRole('menu', { name: /^(O card|A prioridade de) / });
    await menuAberto.getByRole('menuitem').first().waitFor({ timeout: 5000 });
    conferir((await menuAberto.getByRole('menuitem').allInnerTexts()).at(-1) === 'Editar o apelido', rotulo('com o apelido, o menu diz "Editar o apelido"'));
    await p.keyboard.press('Escape');
    await card.locator('.card-semana-abrir').click();
    await ficha.getByRole('button', { name: 'voltar ao original' }).click();
    await ficha.locator('.cu-original').waitFor({ state: 'detached', timeout: 5000 });
    conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
  } finally {
    await ctx.close();
  }
}

/**
 * #491: o apelido pelo clique direito do card com Produção (o card compacto das Produções, na Agenda da fila), no
 * computador e no celular: o menu traz "Dar um apelido" (a prioridade e o apelido), que abre o card completo da Produção
 * no campo do apelido, o mesmo editor do título; o apelido grava e volta ao original.
 */
async function apelidoNoCardDaProducao(navegador, url, conferir) {
  for (const nome of ['computador', 'iPhone 13']) {
    for (const tema of esquemasDaRodada()) {
      const celular = nome !== 'computador';
      const sufixo = `${celular ? 'celular' : 'computador'}-${tema === 'dark' ? 'escuro' : 'claro'}`;
      const rotulo = (t) => `apelido no card da Produção, ${nome}, ${tema === 'dark' ? 'escuro' : 'claro'}: ${t}`;
      const { ctx, p, erros } = await contexto(navegador, 'about:blank', { ...(celular ? aparelho(nome) : { viewport: { width: 1440, height: 900 } }), colorScheme: tema });
      try {
        await ctx.route('**/api/andamento', responderComOCard);
        await p.goto(url);
        await p.waitForSelector('.secao-trello .sanfona');
        await p.waitForTimeout(1200);
        await levarAteAAgenda(p);
        if (!(await p.locator('.secao-trello .sanfona [data-card="agdhoje2"]').count())) await abrirODiaDaAgenda(p, diaDoCard('agdhoje2'));
        const card = p.locator('.secao-trello .sanfona [data-card="agdhoje2"]');
        await card.locator('.prod-card').waitFor({ timeout: 5000 });
        const ficha = p.locator('.card-aberto');
        const campo = ficha.getByRole('textbox', { name: 'Apelido da claquete' });
        const menu = p.getByRole('menu', { name: /^(O card|A prioridade de) / });
        const abrirMenu = async () => {
          const titulo = card.locator('.prod-claquete-texto');
          // no celular o menu abre ao segurar o dedo; aqui, o mesmo evento que o sistema manda ao segurar
          if (celular) await titulo.evaluate((e) => { const r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 20, clientY: r.top + 8 })); });
          else await titulo.click({ button: 'right' });
          await menu.getByRole('menuitem').first().waitFor({ timeout: 5000 });
        };
        await abrirMenu();
        if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/apelido-menu-${sufixo}.png` });
        const itens = await menu.getByRole('menuitem').allInnerTexts();
        conferir(itens.at(-1) === 'Dar um apelido', rotulo(`o menu do clique direito tem "Dar um apelido" (${itens.join(' | ')})`));
        await (celular ? menu.getByRole('menuitem', { name: 'Dar um apelido' }).tap() : menu.getByRole('menuitem', { name: 'Dar um apelido' }).click());
        await campo.waitFor({ state: 'visible', timeout: 5000 });
        conferir(await campo.evaluate((e) => e === document.activeElement), rotulo('abre o card da Produção com o campo do apelido e o foco'));
        await campo.fill('SÉRIE FICTÍCIA, O MENU');
        await campo.press('Enter');
        await ficha.locator('.cu-original').waitFor({ state: 'visible', timeout: 5000 });
        await p.keyboard.press('Escape');
        await ficha.waitFor({ state: 'detached', timeout: 5000 });
        conferir((await card.locator('.prod-claquete-texto').innerText()).includes('SÉRIE FICTÍCIA, O MENU'), rotulo('o apelido gravado no lugar da claquete'));
        await abrirMenu();
        conferir((await menu.getByRole('menuitem').allInnerTexts()).at(-1) === 'Editar o apelido', rotulo('com o apelido, o menu diz "Editar o apelido"'));
        await p.keyboard.press('Escape');
        // desfaz: o "voltar ao original" do card aberto
        await (celular ? card.locator('.prod-card').tap() : card.locator('.prod-card').click());
        await ficha.getByRole('button', { name: 'voltar ao original' }).click();
        await ficha.locator('.cu-original').waitFor({ state: 'detached', timeout: 5000 });
        await p.keyboard.press('Escape');
        conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
      } finally {
        await ctx.close();
      }
    }
  }
}

/**
 * A letra e a versão do roteiro (#166), no iPhone. Na fila, "Substituir a anterior" pergunta "Essa chamada já foi
 * liberada para exibição?": o "Sim" faz a nova virar a letra B, de volta à V1, e a anterior sai da fila. Na agenda, a
 * claquete só mostra o que não é o início ("B"; nada na A V1), e o card aberto diz sempre a letra e a versão e deixa
 * corrigir a resposta: o "Não" refaz a letra e a versão a partir da anterior (A V2). Nada de unha.
 */
async function letraEVersaoNaAgenda(navegador, url, api, conferir) {
  const rotulo = (t) => `letra e versão do roteiro, iPhone 13: ${t}`;
  const d = diaMais(0);
  const claquete = `CHAMADA_LETRA_${d.getDate()}/${d.getMonth() + 1}`;
  const naAgenda = `CHAMADA_CORRIGIR_${d.getDate()}/${d.getMonth() + 1}`;
  // a versão anterior na fila e a nova que a substitui (a pergunta da ficha)
  await por(api, 'agdletraa', meta(claquete, isoLocal(d), 'RJ'), 1);
  await por(api, 'agdletran', meta(claquete, isoLocal(d), 'RJ', { substitui: 'agdletraa' }), 1);
  // na agenda: a que substituiu a A V1 como liberada (a B), para corrigir a resposta
  await por(api, 'agdletrab', meta(naAgenda, isoLocal(d), 'RJ', { letra: 'B', versao: 1, substituiu: { letra: 'A', versao: 1, liberada: true } }), 1);
  await fetch(`${api}/roteiros/agdletrab/trello`, { method: 'POST', headers: cabecalhos, body: JSON.stringify({ jaEsta: { card: 'agdletrab' } }) });
  const lerMeta = async (id) => (await (await fetch(`${api}/roteiros/${id}`, { headers: cabecalhos })).json())?.meta;
  const { ctx, p, erros } = await abrirNoCelular(navegador, url, 'iPhone 13');
  try {
    // a fila: o aviso da versão nova, com os dois botões no celular
    const aviso = p.locator('.ficha-versao', { hasText: claquete });
    await aviso.waitFor({ state: 'visible', timeout: 5000 });
    await aviso.scrollIntoViewIfNeeded();
    await aviso.getByRole('button', { name: 'Substituir a anterior' }).tap();
    const pergunta = aviso.getByRole('group', { name: 'Essa chamada já foi liberada para exibição?' });
    await pergunta.waitFor({ state: 'visible', timeout: 5000 });
    conferir((await pergunta.innerText()).includes('Essa chamada já foi liberada para exibição?'), rotulo('"Substituir a anterior" pergunta se a chamada já foi liberada'));
    conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), rotulo('com a pergunta, a página não rola para o lado'));
    if (CAPTURAS) await aviso.screenshot({ path: `${CAPTURAS}/fila-pergunta-liberacao.png` });
    // "Cancelar" volta aos dois botões; "Sim" substitui com a letra nova
    await pergunta.getByRole('button', { name: 'Cancelar' }).tap();
    await aviso.getByRole('button', { name: 'Substituir a anterior' }).waitFor({ state: 'visible', timeout: 5000 });
    await aviso.getByRole('button', { name: 'Substituir a anterior' }).tap();
    await pergunta.getByRole('button', { name: 'Sim' }).tap();
    let m = null;
    for (let i = 0; i < 30 && !m?.letra; i++) {
      await p.waitForTimeout(200);
      m = await lerMeta('agdletran');
    }
    conferir(m?.letra === 'B' && m?.versao === 1 && m?.substituiu?.liberada === true && !m?.substitui, rotulo(`"Sim": a nova vira a letra B, V1 (${JSON.stringify([m?.letra, m?.versao, m?.substituiu])})`));
    // a tela grava a nova e só depois apaga a anterior: espera o estado
    let sumiu = false;
    for (let i = 0; i < 30 && !sumiu; i++) {
      sumiu = [404, 410].includes((await fetch(`${api}/roteiros/agdletraa`, { headers: cabecalhos })).status);
      if (!sumiu) await p.waitForTimeout(200);
    }
    conferir(sumiu, rotulo('a anterior sai da fila'));

    // a agenda: a claquete com a letra, o card aberto com a letra e a versão, e a correção
    await levarAteAAgenda(p);
    const card = p.locator('.secao-trello .sanfona [data-card="agdletrab"]');
    await card.waitFor({ state: 'visible', timeout: 5000 });
    const nome = async () => (await card.locator('.card-semana-claquete').innerText()).replace(/\s+/g, ' ').trim();
    // #171: o card abre no centro (CardAberto)
    const ficha = p.locator('.card-aberto .cr');
    // #241: a letra e a versão na pastilha do título, como no card universal
    const pastilha = async () => ((await ficha.locator('.cu-versao').count()) ? (await ficha.locator('.cu-versao').textContent()).trim() : '');
    conferir((await nome()) === `RIO ${naAgenda} B`, rotulo(`a claquete da letra B termina em "B", sem a V1 (${await nome()})`));
    await card.scrollIntoViewIfNeeded();
    await card.locator('.card-semana-abrir').tap();
    await p.waitForTimeout(900);
    conferir((await pastilha()) === 'B', rotulo(`o card aberto diz a letra, sem a V1 (${await pastilha()})`));
    const liberacao = ficha.getByRole('switch', { name: 'A versão anterior já foi liberada para exibição' });
    conferir((await liberacao.getAttribute('aria-checked')) === 'true', rotulo('a resposta guardada aparece ligada'));
    conferir((await liberacao.evaluate((e) => e.dataset.dica ?? e.title)) === 'Um ajuste depois de liberada: a letra seguinte, de volta ao início' && (await liberacao.boundingBox()).height >= 44, rotulo('o interruptor diz o que vale na dica e tem 44 px de toque'));
    if (CAPTURAS) await p.locator('.card-aberto').screenshot({ path: `${CAPTURAS}/agenda-letra-b.png` });
    await liberacao.tap();
    await p.waitForFunction(() => document.querySelector('.secao-trello .sanfona [data-card="agdletrab"] .selo-da-versao')?.textContent?.trim() === 'V2', null, { timeout: 5000 });
    await p.waitForTimeout(300);
    conferir((await nome()) === `RIO ${naAgenda} V2` && (await pastilha()) === 'V2', rotulo(`corrigida para "Não": a A V2 (${await nome()}, ${await pastilha()})`));
    let mb = null;
    for (let i = 0; i < 30 && mb?.versao !== 2; i++) {
      await p.waitForTimeout(200);
      mb = await lerMeta('agdletrab');
    }
    conferir(mb?.versao === 2 && !mb?.letra && mb?.substituiu?.liberada === false, rotulo(`a correção fica gravada (${JSON.stringify([mb?.letra, mb?.versao, mb?.substituiu])})`));
    if (CAPTURAS) await p.locator('.card-aberto').screenshot({ path: `${CAPTURAS}/agenda-letra-corrigida.png` });
    const unha = await ficha.locator('.card-semana-liberacao').evaluate((e) => [e, ...e.querySelectorAll('*')].some((x) => parseFloat(getComputedStyle(x).borderLeftWidth) > 1 || /inset/.test(getComputedStyle(x).boxShadow)));
    conferir(!unha, rotulo('nada de unha na correção'));
    conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), rotulo('a página não rola para o lado'));
    conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
  } finally {
    await ctx.close();
  }
  // no computador, a pergunta fica na comparação: o "Substituir a anterior e revisar" pergunta; o "Não" dá a V2
  const rotuloPc = (t) => `letra e versão do roteiro, computador: ${t}`;
  const outra = `CHAMADA_VERSAO_${d.getDate()}/${d.getMonth() + 1}`;
  await por(api, 'agdversaoa', meta(outra, isoLocal(d), 'RJ'), 1);
  await por(api, 'agdversaon', meta(outra, isoLocal(d), 'RJ', { substitui: 'agdversaoa' }), 1);
  const pc = await contexto(navegador, url);
  try {
    const ficha = pc.p.locator('.ficha', { has: pc.p.locator('.ficha-versao', { hasText: outra }) });
    await ficha.getByRole('button', { name: 'Revisar' }).click();
    const dialogo = pc.p.getByRole('dialog', { name: 'Comparar com a versão anterior da fila' });
    await dialogo.waitFor({ state: 'visible', timeout: 5000 });
    // B-S2 (a auditoria de 22/12/2026): os dois botões contornados; substituir pergunta antes
    const decisao = dialogo.locator('.comparar-decisao');
    conferir((await decisao.locator('[role=radio]').count()) === 0 && (await decisao.locator('.botao.primario').count()) === 0, rotuloPc('na versão nova, dois botões e nenhum principal'));
    // B-S3: o véu é o fundo do tema, opaco e sem desfoque na fila de trás
    const veu = await pc.p.evaluate(() => ({ fundo: getComputedStyle(document.querySelector('.comparar.lightbox')).backgroundColor, filtro: getComputedStyle(document.querySelector('.pagina[inert]')).filter }));
    conferir(!/rgba\(.*,\s*0?\.\d+\)|transparent/.test(veu.fundo) && veu.filtro === 'none', rotuloPc(`o véu é opaco e a fila de trás não leva desfoque (${JSON.stringify(veu)})`));
    await decisao.getByRole('button', { name: 'Substituir a anterior e revisar' }).click();
    // nada se perde antes da resposta: as duas continuam na fila
    conferir((await lerMeta('agdversaon'))?.substitui === 'agdversaoa', rotuloPc('antes da resposta, nada é substituído'));
    const pergunta = dialogo.getByRole('group', { name: 'Essa chamada já foi liberada para exibição?' });
    await pergunta.waitFor({ state: 'visible', timeout: 5000 });
    conferir(true, rotuloPc('o "Substituir a anterior e revisar" pergunta se a chamada já foi liberada'));
    if (CAPTURAS) await dialogo.locator('.comparar-cabeca').screenshot({ path: `${CAPTURAS}/comparar-pergunta-liberacao.png` });
    await pergunta.getByRole('button', { name: 'Não' }).click();
    let m = null;
    for (let i = 0; i < 30 && !m?.versao; i++) {
      await pc.p.waitForTimeout(200);
      m = await lerMeta('agdversaon');
    }
    conferir(m?.versao === 2 && !m?.letra && m?.substituiu?.liberada === false, rotuloPc(`"Não": a nova fica na A, como V2 (${JSON.stringify([m?.letra, m?.versao])})`));
    conferir(pc.erros.length === 0, rotuloPc(`nenhum erro na página${pc.erros.length ? `: ${pc.erros.join(' | ')}` : ''}`));
  } finally {
    await pc.ctx.close();
  }
  await semRespostaNoMesmoToque(navegador, url, api, conferir);
}

/**
 * O clique duplo de verdade em "Substituir a anterior e revisar" não responde a pergunta que ele abre, em nenhuma largura;
 * sem a anterior lida, o botão fica apagado, com o "Tentar de novo"; e a linha da liberação do card aberto pela agenda
 * fica inteira à vista, sem o pé por cima.
 */
async function semRespostaNoMesmoToque(navegador, url, api, conferir) {
  const d = diaMais(0);
  const par = async (k) => {
    const claquete = `CHAMADA_DUPLO_${k}_${d.getDate()}/${d.getMonth() + 1}`;
    await por(api, `agdduplo${k}a`, meta(claquete, isoLocal(d), 'RJ'), 1);
    await por(api, `agdduplo${k}n`, meta(claquete, isoLocal(d), 'RJ', { substitui: `agdduplo${k}a` }), 1);
  };
  await por(api, 'agdcorte', meta(`CHAMADA_CORTE_${d.getDate()}/${d.getMonth() + 1}`, isoLocal(d), 'RJ', { letra: 'B', versao: 1, substituiu: { letra: 'A', versao: 1, liberada: true } }), 1);
  await fetch(`${api}/roteiros/agdcorte/trello`, { method: 'POST', headers: cabecalhos, body: JSON.stringify({ jaEsta: { card: 'agdcorte' } }) });
  const situacao = async (id) => (await fetch(`${api}/roteiros/${id}`, { headers: cabecalhos })).status;
  for (const [largura, altura, toque] of [[1440, 900, false], [820, 1100, true], [390, 844, true]]) {
    const rotulo = (t) => `decisão no Comparar, ${largura}px: ${t}`;
    await par(largura);
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: largura, height: altura }, hasTouch: toque, isMobile: largura < 600 });
    try {
      await p.goto(new URL(`#/comparar/agdduplo${largura}n`, url).href);
      const substituir = p.getByRole('button', { name: 'Substituir a anterior e revisar' });
      await p.locator('.comparar-lado').first().waitFor();
      await p.waitForTimeout(900);
      const antes = await substituir.boundingBox();
      // o título, o seletor e os botões, antes, com a pergunta aberta e depois de fechada
      const lugares = () => p.evaluate(() => [...document.querySelectorAll('.comparar-cabeca h1, .comparar-vista, .comparar-decisao button')].map((e) => Object.values(e.getBoundingClientRect().toJSON()).map((n) => Math.round(n * 10) / 10).join(' ')));
      await p.mouse.move(0, 0);
      const parados = await lugares();
      await substituir.dblclick();
      await p.getByRole('group', { name: 'Essa chamada já foi liberada para exibição?' }).waitFor();
      await p.waitForTimeout(600);
      const embaixo = await p.evaluate((r) => [0.02, 0.25, 0.5, 0.75, 0.98].flatMap((x) => [0.1, 0.5, 0.9].map((y) => document.elementFromPoint(r.x + r.width * x, r.y + r.height * y)?.closest('.pergunta-liberacao button')?.textContent)).filter(Boolean), antes);
      conferir(embaixo.length === 0, rotulo(`nenhuma resposta nasce onde estava o botão (${embaixo.join(',')})`));
      conferir((await p.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Sim', rotulo('o foco não vai sozinho para o "Sim"'));
      conferir((await situacao(`agdduplo${largura}a`)) === 200, rotulo('o clique duplo não apaga a anterior'));
      // o segundo toque do mesmo clique duplo, caindo numa resposta, também não vale
      await p.getByRole('button', { name: 'Sim' }).dispatchEvent('click', { detail: 2 });
      await p.waitForTimeout(600);
      conferir((await situacao(`agdduplo${largura}a`)) === 200, rotulo('clique com detail 2 não responde'));
      await p.mouse.move(0, 0);
      const abertos = await lugares();
      conferir(String(abertos) === String(parados), rotulo(`nada se mexe ao abrir a pergunta (${parados.filter((l, i) => l !== abertos[i]).join(' | ')} -> ${abertos.filter((l, i) => l !== parados[i]).join(' | ')})`));
      if (largura >= 601) {
        const linha = await p.evaluate(() => {
          const caixa = (s) => [...document.querySelectorAll(s)].map((e) => e.getBoundingClientRect());
          const pecas = caixa('.comparar-pergunta .pergunta-liberacao > *');
          const cabeca = caixa('.comparar-cabeca')[0];
          const decisao = caixa('.comparar-decisao > button');
          return { meios: pecas.map((r) => Math.round(r.y + r.height / 2)), esquerda: Math.round(pecas[0].x - cabeca.x), direita: Math.round(decisao.at(-1).right - pecas.at(-1).right) };
        });
        conferir(Math.max(...linha.meios) - Math.min(...linha.meios) <= 3, rotulo(`o texto e as três respostas numa linha (${linha.meios})`));
        conferir(largura >= 1062 ? linha.direita === 0 : linha.esquerda === 0, rotulo(`a pergunta alinhada ${largura >= 1062 ? 'à direita dos botões' : 'à esquerda'} (${JSON.stringify(linha)})`));
      }
      await p.getByRole('button', { name: 'Cancelar' }).click();
      await p.locator('.comparar-pergunta').waitFor({ state: 'detached' });
      await p.mouse.move(0, 0);
      await p.waitForTimeout(300);
      conferir(String(await lugares()) === String(parados), rotulo('nem ao fechar'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));

      // a leitura da anterior falha: nada se substitui; o "Tentar de novo" lê de novo
      await par(`f${largura}`);
      const rota = (u) => u.pathname === `/api/roteiros/agdduplof${largura}a`;
      await ctx.route(rota, (r) => (r.request().method() === 'GET' ? r.fulfill({ status: 500, json: { erro: 'x' } }) : r.continue()));
      await p.goto(new URL(`#/comparar/agdduplof${largura}n`, url).href);
      await p.getByText('Não consegui ler a versão anterior.').waitFor({ timeout: 8000 }).catch(() => {});
      conferir(await substituir.isDisabled(), rotulo('sem ler a anterior, o "Substituir" fica apagado'));
      await ctx.unroute(rota);
      await p.getByRole('button', { name: 'Tentar de novo' }).click({ timeout: 3000 }).catch(() => {});
      await p.waitForTimeout(1200);
      conferir(!(await substituir.isDisabled()) && (await p.getByText('Não consegui ler a versão anterior.').count()) === 0, rotulo('o "Tentar de novo" lê, e o botão volta'));

      // a linha da liberação no card aberto pela agenda, inteira: nada por cima dela
      await p.goto(url);
      await p.waitForSelector('.secao-trello .sanfona');
      await levarAteAAgenda(p);
      const card = p.locator('.secao-trello [data-card="agdcorte"]').first();
      await card.waitFor({ state: 'visible', timeout: 5000 });
      await card.scrollIntoViewIfNeeded();
      await card.locator('.card-semana-abrir').click();
      const interruptor = p.locator('.card-aberto .card-semana-liberacao .interruptor');
      await interruptor.waitFor();
      await p.waitForTimeout(1500);
      const coberto = await interruptor.evaluate((e) => {
        e.scrollIntoView({ block: 'nearest' });
        const r = e.getBoundingClientRect();
        // a faixa do pé não recebe o clique (pointer-events: none): mede pela caixa dela
        const pe = e.closest('.card-aberto').querySelector('.cu-pe');
        const topoDaFaixa = pe.getBoundingClientRect().top - parseFloat(getComputedStyle(pe, '::before').height);
        return Math.round(r.bottom - topoDaFaixa);
      });
      conferir(coberto <= 0, rotulo(`o pé não cobre a linha da liberação (${coberto}px por cima)`));
    } finally {
      await ctx.close();
    }
  }
}

/** Liga ou desliga "Mostrar o código das versões" (#152) nas Preferências da Configuração, pelo menu do perfil, e volta
    à tela de antes. */
async function mostrarOCodigo(p, ligado) {
  await p.locator('.perfil-botao').click();
  const passos = await irAsPreferencias(p);
  const interruptor = p.locator('.preferencia-codigo-versoes');
  await interruptor.waitFor();
  if ((await interruptor.getAttribute('aria-checked')) !== String(ligado)) await interruptor.click();
  await p.waitForFunction((v) => document.querySelector('.preferencia-codigo-versoes')?.getAttribute('aria-checked') === v, String(ligado));
  await p.evaluate((n) => history.go(-n), passos);
  await p.locator('.secao-trello').first().waitFor();
  await p.waitForTimeout(400);
}

/**
 * A etiqueta da campanha no card da agenda (#181): a mesma pílula de Produções e da Pauta, a primeira e "+N", fora do
 * botão do card; o clique leva à página da campanha (#180). As campanhas vêm no andamento (pela rota,
 * como o resto do andamento deste e2e; a rota de verdade é a do teste de servidor das campanhas). Claro e escuro, no
 * computador e no celular.
 */
async function campanhaNaAgenda(navegador, url, conferir) {
  const COM_CAMPANHAS = {
    ...ANDAMENTO,
    agdhoje1: { ...ANDAMENTO.agdhoje1, campanhas: [{ id: 'campE2eLanc', nome: 'Lançamento Fictício' }, { id: 'campE2eAesp', nome: 'AESP Fictícia' }] },
    agdhoje3: { ...ANDAMENTO.agdhoje3, campanhas: [{ id: 'campE2eLanc', nome: 'Lançamento Fictício' }] },
  };
  const pasta = CAPTURAS || CAPTURAS_SUFIXO;
  for (const [rotulo, opcoes] of [
    ['computador-claro', { viewport: { width: 1440, height: 900 }, colorScheme: 'light' }],
    ['computador-escuro', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }],
    ['celular-claro', { ...aparelho('iPhone 13'), colorScheme: 'light' }],
  ]) {
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { ...opcoes, ...(pasta ? { deviceScaleFactor: 2 } : {}) });
    try {
      await ctx.route('**/api/andamento', (r) => r.fulfill({ json: COM_CAMPANHAS }));
      await p.goto(url);
      await p.waitForSelector('.secao-trello .sanfona');
      const card = (id) => p.locator(`.secao-trello .card-semana[data-card="${id}"]`);
      await card('agdhoje1').waitFor();
      // #285: a agenda da fila é sempre a reduzida: no card, só a claquete; a etiqueta da campanha fica para o card aberto
      conferir(await card('agdhoje1').locator('.campanhas').isHidden(), `${rotulo}: na agenda reduzida, a etiqueta fica para o card aberto`);
      conferir(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${rotulo}: a página não rola para o lado`);
      await card('agdhoje1').scrollIntoViewIfNeeded();
      if (pasta) {
        await p.waitForTimeout(300);
        await p.screenshot({ path: `${pasta}/agenda-campanha-${rotulo}.png` });
      }
      // #171: o card abre no centro (CardAberto, o mesmo da Pauta, das Produções e dos Filmes), com todas as campanhas
      const abre = card('agdhoje1').locator('.card-semana-abrir');
      if (rotulo.startsWith('celular')) await abre.tap();
      else await abre.click();
      const ficha = p.getByRole('dialog').locator('.cr');
      await ficha.waitFor();
      conferir((await ficha.locator('.campanhas .campanha-nome').allTextContents()).join('|') === 'Lançamento Fictício|AESP Fictícia', `${rotulo}: o card aberto com todas as campanhas`);
      conferir((await p.locator('.card-aberto-camada').evaluate((c) => c.parentElement === document.body)) === true, `${rotulo}: o card aberto no centro, por cima da página`);
      const etiqueta = ficha.locator('.campanhas').first();
      const unha = await etiqueta.locator('.campanha').first().evaluate((e) => ({ borda: parseFloat(getComputedStyle(e).borderLeftWidth), sombra: getComputedStyle(e).boxShadow }));
      conferir(unha.borda === 0 && !/inset/.test(unha.sombra), `${rotulo}: a etiqueta sem unha`);
      if (pasta) {
        await p.waitForTimeout(400);
        await p.screenshot({ path: `${pasta}/agenda-card-aberto-${rotulo}.png` });
      }
      // o clique na etiqueta leva à página da campanha (#180), como em qualquer tela (a campanha fictícia não existe no
      // servidor: a página diz que ela não existe mais, mas o endereço é o dela)
      await etiqueta.getByRole('button', { name: 'Abrir a campanha Lançamento Fictício' }).click();
      const foi = await p.waitForFunction(() => location.hash === '#/campanhas/campE2eLanc', null, { timeout: 5000 }).then(() => true, () => false);
      conferir(foi, `${rotulo}: a etiqueta abre a página da campanha`);
      conferir(erros.length === 0, `${rotulo}: sem erros na página (${erros.join(' | ')})`);
    } finally {
      await ctx.close();
    }
  }
}

/**
 * A busca na agenda (#171): toda tela de lista ou agenda tem a lupa (BuscaNaLupa). A da fila busca também na agenda No
 * Trello: os cards que não batem saem, e sem nenhum a agenda fica, com o "nada com “x” na agenda" à mão.
 */
async function buscaNaAgenda(navegador, url, conferir) {
  const rotulo = (t) => `busca na agenda, computador: ${t}`;
  const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 } });
  try {
    await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
    await p.goto(url);
    await p.waitForSelector('.secao-trello .sanfona');
    await p.waitForTimeout(900);
    // nada de check verde (#171): o entregue e o pronto vão na bolinha de estado
    await semCheckVerde(p, 'busca na agenda, computador');
    // #254: nenhuma barra de rolagem por cima de um canto arredondado
    const cantos = await rolagemNosCantos(p);
    conferir(cantos.length === 0, rotulo(`a barra fora dos cantos (${cantos.join(', ')})`));
    conferir((await p.locator('.secao-trello .card-semana-etapa.entregue .bolinha-estado.entregue').count()) >= 1, rotulo('o entregue leva a bolinha de estado'));
    const cards = p.locator('.secao-trello .card-semana');
    const antes = await cards.count();
    const alvo = (await p.locator('.secao-trello .card-semana[data-card="agdhoje1"] .card-semana-claquete').innerText()).trim().replace(/^RIO /, '').split(/\s+/)[0]; // sem o "RIO" da praça, que todos os do Rio têm
    await p.keyboard.press('/');
    await p.keyboard.type(alvo, { delay: 20 });
    await p.waitForTimeout(700);
    const depois = await cards.count();
    conferir(depois >= 1 && depois < antes && (await p.locator('.secao-trello .card-semana[data-card="agdhoje1"]').count()) === 1, rotulo(`a lupa filtra a agenda (${antes} → ${depois}, "${alvo}")`));
    await p.locator('.lupa-da-barra input').fill('zzzqqq');
    const nada = p.locator('.secao-trello .nada-na-busca');
    await nada.waitFor({ timeout: 5000 });
    conferir((await nada.textContent()).trim() === 'nada com “zzzqqq” na agenda', rotulo(`sem nenhum, a agenda fica e diz à mão (${(await nada.textContent()).trim()})`));
    conferir((await nada.evaluate((e) => getComputedStyle(e).fontFamily)).includes('Inter'), rotulo('o vazio da busca na Inter (#262)'));
    if (CAPTURAS) await p.screenshot({ path: `${CAPTURAS}/agenda-busca-vazia.png` });
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    conferir((await cards.count()) === antes, rotulo('o Esc limpa e a agenda volta inteira'));
    // por exibição, o sem data só aparece para quem procura
    await p.keyboard.press('/');
    await p.keyboard.type('VT_INSTITUCIONAL', { delay: 10 });
    const achado = p.locator('.secao-trello .sem-data [data-card="agdsemdata2"]');
    await achado.waitFor({ timeout: 5000 });
    conferir((await achado.count()) === 1, rotulo('a lupa acha o card sem data de exibição'));
    await p.keyboard.press('Escape');
    await p.waitForTimeout(700);
    conferir((await p.locator('.secao-trello .sem-data').count()) === 0, rotulo('sem o termo, o sem data sai de novo'));
    conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
  } finally {
    await ctx.close();
  }
}

/** Dois dedos no trackpad passam a semana (#230): um gesto longo, com a inércia, passa uma só; o de cima para baixo
    não passa. #379: a sanfona cabe na largura (nada rola de lado), então não há mais a semana estreita que rolava. */
async function gestoNaSemana(navegador, url, conferir) {
  const periodoNaTela = (p) => p.evaluate(() => document.querySelector('.secao-trello .semana-nav b').textContent);
  const esperarPeriodo = async (p, n) => {
    for (let i = 0; i < 40 && (await periodoNaTela(p)) !== periodoDaSemana(n); i++) await p.waitForTimeout(100);
    return periodoNaTela(p);
  };
  for (const reduzido of [false, true]) {
    const rotulo = (t) => `gesto de lado${reduzido ? ' (movimento reduzido)' : ''}: ${t}`;
    const { ctx, p, erros } = await contexto(navegador, 'about:blank', { viewport: { width: 1440, height: 900 }, reducedMotion: reduzido ? 'reduce' : 'no-preference', ...(CAPTURAS && !reduzido ? { recordVideo: { dir: `${CAPTURAS}/video`, size: { width: 1440, height: 900 } } } : {}) });
    try {
      await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
      await p.goto(url);
      await p.waitForSelector('.secao-trello .sanfona');
      await p.waitForTimeout(1200);
      await p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
      const ponto = await centroDe(p, `.secao-trello .sanfona-dia[data-coluna-dia="${isoMais(0)}"] .sanfona-aberto`);
      let sinal = '';
      await gestoDeLado(p, ponto, 1, { antes: async () => (sinal = await p.evaluate((sel) => [...document.querySelectorAll(`.secao-trello :is(${sel})`)].map((e) => e.style.translate).find(Boolean) ?? '', DA_SEMANA)) });
      if (CAPTURAS && !reduzido) await p.screenshot({ path: `${CAPTURAS}/gesto-depois.png` });
      conferir((await esperarPeriodo(p, 1)) === periodoDaSemana(1), rotulo(`para a direita, com a inércia, passa uma semana só (${await periodoNaTela(p)})`));
      await p.waitForTimeout(800);
      conferir((await periodoNaTela(p)) === periodoDaSemana(1), rotulo('e fica nela quando a inércia acaba'));
      conferir(reduzido ? sinal === '' : /^-\d/.test(sinal), rotulo(reduzido ? 'sem o sinal que acompanha o gesto' : `a semana acompanha o gesto, de leve, antes de passar (${sinal})`));
      await p.waitForTimeout(600);
      await gestoDeLado(p, ponto, -1);
      conferir((await esperarPeriodo(p, 0)) === periodoDaSemana(0), rotulo('para a esquerda volta uma semana só'));
      await p.waitForTimeout(600);
      await gestoVertical(p, ponto);
      await p.waitForTimeout(800);
      conferir((await periodoNaTela(p)) === periodoDaSemana(0), rotulo('de cima para baixo, a semana fica'));
      conferir(erros.length === 0, rotulo(`nenhum erro na página${erros.length ? `: ${erros.join(' | ')}` : ''}`));
    } finally {
      await ctx.close();
    }
  }
}

/* ---------- todas as Produções na Agenda ---------- */

/** Os nomes que dão trabalho à coluna estreita, com a praça e a letra; a data é a de depois de amanhã. */
const NOMES_DIFICEIS = [
  ['Feira {d} (AH)', 'G5'],
  ['Feira {d} (AH)', 'SP'],
  ['Feira Letra {d} - D', 'SP'],
  ['Feira Dupla {d} RJ (AH)', 'RJ'],
  ['Dobro {d} AH (AH)', 'RJ'],
  ['{d} Especial da Virada do Ano com nome longo depois da data inteira', 'RJ'],
  ['Festa {d} com um complemento bem comprido depois da data que não acaba (AH)', 'RJ'],
  ['CHAMADA_COMPRIDA_DO_ESPECIAL_DE_FIM_DE_ANO_COM_MUITAS_PALAVRAS_{d} (NAH)', 'SP'],
  ['Superincrivelmentecompridasemnenhumespaconomeio {d} (AH)', 'RJ'],
  ['VT Institucional da Casa Fictícia {d}', 'RJ'],
];

/**
 * A Agenda com todas as Produções: uma leitura só ao abrir; o nome em até três linhas em toda largura, com a data e a
 * praça à vista e o "…" só no corte; as medidas em lote (nada de medir e escrever card a card); a lixeira só no card do
 * roteiro sem Produção, sem cobrir nada no toque; nada passa da janela a 601 px.
 */
async function todasAsProducoes(navegador, url, db, conferir) {
  const dia = diaMais(2);
  const dm = `${dia.getDate()}/${dia.getMonth() + 1}`;
  const agora = new Date().toISOString();
  const por = db.prepare("INSERT OR IGNORE INTO producoes (id, claquete, praca, etapa, exibicao_em, entrada_em, criada_em, atualizada_em, designers, artes) VALUES (?, ?, ?, 'produzindo', ?, ?, ?, ?, '[]', '[]')");
  const ids = [];
  for (let volta = 0; volta < 4; volta++)
    NOMES_DIFICEIS.forEach(([nome, praca], i) => {
      const id = `agdprod${volta}x${i}`;
      ids.push(id);
      por.run(id, nome.replace('{d}', dm), praca, isoLocal(dia), agora, agora, agora);
    });
  const larguras = [
    ['computador', { viewport: { width: 1440, height: 900 } }],
    ['janela estreita', { viewport: { width: 1024, height: 900 } }],
    ['tablet', { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true }],
    ['601 px', { viewport: { width: 601, height: 900 }, hasTouch: true, isMobile: true }],
    ['celular', aparelho('iPhone 13')],
  ];
  try {
    for (const [nome, opcoes] of larguras) {
      const rotulo = (t) => `Produções na Agenda, ${nome}: ${t}`;
      const { ctx, p } = await contexto(navegador, 'about:blank', opcoes);
      // cada leitura da Fila (ao abrir e a cada aviso do servidor) lê o andamento e a Agenda uma vez
      const pedidos = { andamento: 0, agenda: 0 };
      p.on('request', (r) => {
        if (/\/api\/andamento/.test(r.url())) pedidos.andamento++;
        if (/\/api\/producoes\/agenda/.test(r.url())) pedidos.agenda++;
      });
      await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
      // quantas vezes uma medida do nome vem logo depois de um nome escrito
      await ctx.addInitScript(() => {
        window.__idas = 0;
        let escreveu = false;
        const altura = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
        const CAIXA = '.prod-claquete, .card-semana-claquete';
        Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
          ...altura,
          get() {
            if (escreveu && this.matches(CAIXA)) {
              window.__idas++;
              escreveu = false;
            }
            return altura.get.call(this);
          },
        });
        const trocar = Element.prototype.replaceChildren;
        Element.prototype.replaceChildren = function (...filhos) {
          if (this.closest(CAIXA)) escreveu = true;
          return trocar.apply(this, filhos);
        };
      });
      try {
        await p.goto(url);
        await p.waitForSelector('.secao-trello .sanfona .card-semana-producao, .secao-trello .sanfona .card-semana');
        await p.waitForTimeout(1500);
        conferir(pedidos.agenda > 0 && pedidos.agenda <= pedidos.andamento, rotulo(`uma leitura da Agenda por leitura da Fila (${pedidos.agenda} de ${pedidos.andamento})`));
        const idas = await p.evaluate(() => window.__idas);
        conferir(idas <= 5, rotulo(`os nomes medidos em lote (${idas} idas e voltas, ${ids.length} Produções)`));
        await abrirODiaDaAgenda(p, isoLocal(dia));
        await p.waitForTimeout(600);
        const vistos = await p.evaluate((ids) => {
          const cards = [...document.querySelectorAll('.secao-trello .sanfona .card-semana-producao')].filter((c) => ids.some((id) => c.dataset.card === `producao:${id}`) && c.getClientRects().length);
          return cards.map((c) => {
            const q = c.querySelector('.prod-claquete');
            return { id: c.dataset.card.slice(9), texto: q.innerText.replace(/\s+/g, ' ').trim(), linhas: Math.round(q.offsetHeight / parseFloat(getComputedStyle(q).lineHeight)), passa: q.scrollWidth > q.clientWidth + 1 };
          });
        }, ids);
        conferir(vistos.length === ids.length, rotulo(`cada Produção é um card (${vistos.length} de ${ids.length})`));
        const ruins = vistos.filter((v) => v.linhas > 3 || v.passa || !v.texto.includes(dm));
        conferir(!ruins.length, rotulo(`o nome em até três linhas, com a data à vista (${JSON.stringify(ruins.slice(0, 3))})`));
        const nomeDe = (i) => vistos.find((v) => v.id === `agdprod0x${i}`)?.texto;
        if (nome === 'computador') {
          const inteiros = [0, 1, 2, 3, 4].map(nomeDe);
          conferir(JSON.stringify(inteiros) === JSON.stringify([`Feira ${dm} (AH)`, `Feira ${dm} SP (AH)`, `Feira Letra ${dm} SP D`, `RIO Feira Dupla ${dm} RJ (AH)`, `RIO Dobro ${dm} (AH)`]), rotulo(`o nome com a praça, a letra e o código uma vez só (${inteiros.join(' | ')})`));
          conferir(nomeDe(5).startsWith(`RIO ${dm} Especial`) && nomeDe(5).endsWith('…'), rotulo(`o que começa pela data encurta só no fim ("${nomeDe(5)}")`));
          conferir(nomeDe(6).startsWith(`RIO Festa ${dm} com `) && nomeDe(6).endsWith('… (AH)'), rotulo(`o texto depois da data encurta antes do código ("${nomeDe(6)}")`));
        }
        const lixeiras = await p.evaluate(() => {
          const lixos = [...document.querySelectorAll('.secao-trello .card-lixo')].filter((l) => l.getClientRects().length);
          const cobre = [];
          for (const l of lixos) {
            const b = l.getBoundingClientRect();
            const c = l.closest('[data-card]');
            const textos = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
            for (let t = textos.nextNode(); t; t = textos.nextNode()) {
              if (l.contains(t) || !t.data.trim()) continue;
              const g = document.createRange();
              g.selectNodeContents(t);
              if ([...g.getClientRects()].some((r) => r.width && r.left < b.right && b.left < r.right && r.top < b.bottom && b.top < r.bottom)) cobre.push(t.data);
            }
          }
          return { quantas: lixos.length, comProducao: document.querySelectorAll('.card-semana-producao .card-lixo').length, cobre };
        });
        conferir(!lixeiras.comProducao, rotulo('sem lixeira no card com Produção'));
        if (opcoes.hasTouch) conferir(nome === 'celular' ? lixeiras.quantas === 0 : !lixeiras.cobre.length, rotulo(`no toque, a lixeira não cobre texto (${lixeiras.quantas} à vista; ${lixeiras.cobre.join(', ')})`));
        const passam = await p.evaluate(() => [...document.querySelectorAll('.secao-trello-topo *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 0.5).map((e) => e.className));
        conferir(!passam.length, rotulo(`o topo da Agenda cabe na janela (${passam.join(', ')})`));
      } finally {
        await ctx.close();
      }
    }
  } finally {
    db.prepare("DELETE FROM producoes WHERE id LIKE 'agdprod%'").run();
  }
}

async function principal() {
  const amb = await subir();
  // a agenda mora na Fila, em #/designer (a raiz é o Hoje, #269)
  amb.url = `${amb.url}#/designer`;
  const navegador = await chromium.launch();
  let falhou = false;
  const conferir = (ok, oque) => {
    console.log(`${ok ? 'ok  ' : 'FALHOU'} ${oque}`);
    if (!ok) falhou = true;
  };
  try {
    await semearAgenda(amb.api);
    prepararOResumo(amb.db);
    // SO=campanha roda só a etiqueta da campanha (#181)
    if (process.env.SO === 'campanha') {
      await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
      return void (await campanhaNaAgenda(navegador, amb.url, conferir));
    }
    // SO=gesto roda só o gesto de lado que passa a semana (#230)
    if (process.env.SO === 'gesto') {
      await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
      return void (await gestoNaSemana(navegador, amb.url, conferir));
    }
    // SO=resumo roda só o card resumido (#241)
    if (process.env.SO === 'resumo') {
      await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
      return void (await cardResumido(navegador, amb.url, conferir));
    }
    // SO=card roda só o card aberto no centro, a busca e o apelido (#171)
    if (process.env.SO === 'card') {
      await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
      await cardResumido(navegador, amb.url, conferir);
      await campanhaNaAgenda(navegador, amb.url, conferir);
      await buscaNaAgenda(navegador, amb.url, conferir);
      await apelidoNaAgenda(navegador, amb.url, amb.api, conferir);
      await apelidoPeloLapis(navegador, amb.url, conferir);
      await apelidoNoCardDaProducao(navegador, amb.url, conferir);
      await letraEVersaoNaAgenda(navegador, amb.url, amb.api, conferir);
      return;
    }
    // SO=filtro roda só o filtro das prioridades (#285)
    if (process.env.SO === 'filtro') {
      await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
      return void (await filtroDasPrioridades(navegador, amb.url, conferir));
    }
    // SO=criterio roda só as abas do critério (#455: o card anda de uma coluna para a outra)
    if (process.env.SO === 'criterio') {
      await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
      return void (await criterio(navegador, amb.url, conferir));
    }
    // SO=computador roda só a agenda no computador (as trocas de semana)
    if (process.env.SO === 'computador') {
      await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
      return void (await computador(navegador, amb.url, conferir));
    }
    // o tour da revisão já visto (senão o convite cobre a tela)
    await fetch(`${amb.api}/eu/tour`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': LIA } });
    // SO=semdata roda só o card aberto que perde a data, o card em dois lugares e a troca de critério sem corte nem salto
    if (process.env.SO === 'semdata') {
      await trocaSemCorteNemSalto(navegador, amb.url, conferir);
      await cardEmDoisLugares(navegador, amb.url, conferir);
      return void (await cardAbertoPerdeAData(navegador, amb.url, amb.api, conferir));
    }
    // SO=sanfona roda só a Agenda na sanfona da semana (#379), com o dia cheio e as capturas
    if (process.env.SO === 'sanfona') {
      await sanfonaNaAgenda(navegador, amb.url, conferir);
      await capturasDaSanfona(navegador, amb.url);
      return void (await diaCheio(navegador, amb.url, amb.api, conferir));
    }
    // SO=producoes roda só as Produções na Agenda (os nomes, a lixeira, a leitura)
    await todasAsProducoes(navegador, amb.url, amb.db, conferir);
    if (process.env.SO === 'producoes') return;
    await sanfonaNaAgenda(navegador, amb.url, conferir);
    await capturasDaSanfona(navegador, amb.url);
    await computador(navegador, amb.url, conferir);
    await gestoNaSemana(navegador, amb.url, conferir);
    await filtroDasPrioridades(navegador, amb.url, conferir);
    await criterio(navegador, amb.url, conferir);
    await trocaSemCorteNemSalto(navegador, amb.url, conferir);
    await cardEmDoisLugares(navegador, amb.url, conferir);
    await cardAbertoPerdeAData(navegador, amb.url, amb.api, conferir);
    await cardResumido(navegador, amb.url, conferir);
    await campanhaNaAgenda(navegador, amb.url, conferir);
    await buscaNaAgenda(navegador, amb.url, conferir);
    await semearRevisao(amb.api);
    await encolhida(navegador, amb.url, conferir);
    await apelidoNaAgenda(navegador, amb.url, amb.api, conferir);
    await apelidoPeloLapis(navegador, amb.url, conferir);
    await apelidoNoCardDaProducao(navegador, amb.url, conferir);
    await letraEVersaoNaAgenda(navegador, amb.url, amb.api, conferir);
    // por último: semeia o dia cheio
    await diaCheio(navegador, amb.url, amb.api, conferir);
  } catch (e) {
    conferir(false, e instanceof Error ? e.stack ?? e.message : String(e));
  } finally {
    await navegador.close();
    await amb.descer();
  }
  process.exit(falhou ? 1 : 0);
}

module.exports = { semearAgenda, semearRevisao, abrirNoCelular, aparelho, levarAteAAgenda, ANDAMENTO, ANDAMENTO_DO_RESUMO, andamentoComOCard, prepararOResumo };
if (require.main === module) void principal();
