// Ponta a ponta da troca de semana parada, rodado à parte do vitest: `npm run e2e:troca-de-semana`.
//
// Na Pauta, na Agenda da Fila, nos Filmes e na escala do design, grava quadro a quadro onde está cada peça da tela durante
// a troca (as setas, as setas seguidas, o teclado, o gesto, o "voltar para hoje") e confere que só o conteúdo dos dias
// troca: o topo e a largura das colunas não andam mais que 1 px, o que está embaixo do que muda anda uma vez só, nenhum
// branco fica depois que a troca assenta e a página rolada (no topo, no meio, no fim) não pula. No Montar a pauta, o dia
// de antes fica até o novo chegar, com a página onde estava, e no meio da troca (o servidor lento) nada dele se edita, se
// arrasta nem se grava no dia errado.
// As peças são achadas pelo papel (o nome do botão, a classe da peça), nunca pelo lugar delas na página.
//
// O relógio do navegador fica parado em 17/12/2026: a semana de hoje é cheia, a seguinte vazia e a outra cruza o ano.
// A pauta, o "para escalar", os filmes e a escala vêm pela rota (inventados), para a resposta poder demorar.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:troca-de-semana
// Com MEDIR=arquivo.json, só mede todos os casos e grava as medidas, sem conferir. Com FILME=pasta, grava os quadros da
// mesma troca na Pauta e na Agenda, com a página rolada. Com CASO=expressão, só os casos (a tela e a largura) que batem com ela.
const assert = require('node:assert/strict');
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela } = require('./chegar.cjs');
const { gestoDeLado, dedoDeLado, centroDe } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:troca-de-semana');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const HOJE = '2026-12-17';
const SEGUNDA = '2026-12-14';
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const semanaDe = (iso) => mais(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;

/* ---------- a pauta inventada ---------- */

const EDITORES = [
  ['Ana Ribeiro', '06:00', '15:00'],
  ['Bruno Teixeira', '14:00', '22:53'],
  ['Carla Duarte', '22:00', '06:00'],
];
// quantas claquetes cada editor tem por dia, por semana a partir da de hoje: vazia na seguinte
const CLAQUETES = { [-3]: 1, [-2]: 5, [-1]: 3, 0: 4, 1: 0, 2: 2, 3: 1 };

function semanaDaPauta(segunda) {
  const n = CLAQUETES[Math.round((Date.parse(segunda) - Date.parse(SEGUNDA)) / (7 * 86_400_000))] ?? 0;
  const dias = Array.from({ length: 7 }, (_, i) => mais(segunda, i));
  const linhas = [];
  dias.forEach((dia, d) => {
    EDITORES.forEach(([editor, ini, fim], e) => {
      const doDia = n ? 1 + ((n * (d + 1) + e) % (n + 1)) : 0;
      for (let k = 0; k < doDia; k++) {
        const texto = `Atração ${'ABCDEFGH'[(d + k) % 8]}${e + 1} ${diaMes(mais(dia, 2))}`;
        linhas.push({
          id: `l-${dia}-${e}-${k}`, dia, editor, tipo: 'claquete', texto, semVersao: texto, versoes: [], chave: `c-${dia}-${e}-${k}`,
          turno: { inicio: ini, fim },
          producoes: [{ id: `p-${dia}-${e}-${k}`, claquete: texto, praca: 'G5', etapa: ['entrada', 'produzindo', 'entregue'][(d + k) % 3], artes: 3, prontas: k % 3, designers: ['Dora Lima'], alta: false, entradaEm: null, entregaEm: null }],
        });
      }
    });
  });
  // o recado do dia de hoje: o aviso sem editor, só nesta semana
  if (segunda === SEGUNDA) linhas.push({ id: 'l-recado', dia: HOJE, editor: '', tipo: 'aviso', texto: 'Reunião geral às 10h na ilha 4', semVersao: 'Reunião geral às 10h na ilha 4', versoes: [], turno: null });
  return {
    inicio: segunda, dias, editores: EDITORES.map(([e]) => e), linhas, alteradoEm: null, filtro: null, voce: { editor: 'Carla Duarte', designer: null },
    resumo: { semEditor: n * 3, semCard: n * 4, alteradoEm: `${HOJE}T11:00:00.000Z` }, origem: 'banco', copiaEm: null, fora: [], escala: [], turnos: [],
  };
}
const PARA_ESCALAR = { comDia: [], claquetes: ['Festa da Vila', 'Novela Sol', 'Show da Tarde'].map((c, i) => ({ claquete: `${c} 22/12`, chave: `pe-${i}`, pracas: ['G5'], etapa: 'entrada', entradaEm: null, producoes: [`pe-${i}`], comApelido: '', versoesLidas: [] })) };

/* ---------- a agenda inventada ---------- */

// quantos cards em cada dia, contado de hoje (a semana de hoje vai de ontem a daqui a cinco dias)
const CARDS = { '-15': 1, '-13': 4, '-11': 2, '-8': 3, '-7': 6, '-5': 2, '-3': 8, '-1': 2, 0: 5, 1: 1, 2: 3, 4: 2, 14: 2, 15: 4, 17: 1 };
async function semear(api) {
  const cabecalhos = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': 'redacao@exemplo.com' };
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'LOC: TEXTO FICTÍCIO.' }] }] };
  const agora = new Date().toISOString();
  const por = async (id, claquete, data) => {
    const meta = { claquete, titulo: claquete, programa: 'Programa Fictício', tipoPrograma: 'variedades', dataExibicao: data, capitulo: null, edicao: '', praca: 'RJ', redator: 'Redator Fictício', editor: 'Editora Fictícia', locutor: '', duracao: '', artes: '', material: [], revisar: [] };
    const r = await fetch(`${api}/roteiros/${id}`, { method: 'PUT', headers: cabecalhos, body: JSON.stringify({ roteiro: { id, meta, doc, revisao: 1, criadoEm: agora, atualizadoEm: agora, publico: true }, nArtes: 2 }) });
    assert.equal(r.status, 200, `semear ${id}`);
    const t = await fetch(`${api}/roteiros/${id}/trello`, { method: 'POST', headers: cabecalhos, body: JSON.stringify({ jaEsta: { card: id } }) });
    assert.equal(t.status, 200, `semear ${id} no Trello`);
  };
  for (const [n, quantos] of Object.entries(CARDS)) for (let k = 0; k < quantos; k++) await por(`tds${Number(n) + 50}x${k}`, `CHAMADA_${'ABCDEFGH'[k]}_${diaMes(mais(HOJE, Number(n)))}`, mais(HOJE, Number(n)));
  await por('tdssemdata', 'VT_INSTITUCIONAL', '');
}
const ANDAMENTO = Object.fromEntries(
  Object.entries(CARDS).flatMap(([n, quantos]) =>
    Array.from({ length: quantos }, (_, k) => [
      `tds${Number(n) + 50}x${k}`,
      { status: [k % 2 ? 'PRODUZINDO' : 'FINALIZADO'], designers: ['Ana Arte'], entregue: k % 2 === 0, entrega: k % 2 ? null : `${mais(HOJE, Number(n) - 1)}T18:00:00.000Z`, entrada: `${mais(HOJE, Number(n) - 2)}T15:00:00.000Z`, prioridade: k === 0 },
    ]),
  ),
);

/* ---------- os filmes e a escala inventados ---------- */

// quantas exibições em cada dia, contado de hoje (a semana de hoje vai de ontem a daqui a cinco dias); a seguinte, vazia
const EXIBICOES = { '-14': 1, '-8': 2, '-7': 1, '-3': 3, 0: 3, 1: 2, 2: 2, 3: 1, 4: 2, 5: 2, 14: 1 };
const FILMES = {
  hoje: HOJE,
  filmes: Object.entries(EXIBICOES).flatMap(([n, quantas]) =>
    Array.from({ length: quantas }, (_, k) => ({
      id: `f${n}-${k}`, titulo: `Filme Inventado ${'ABC'[k]}${n}`, ano: 2001, pasta: '', projeto: { win: '', mac: '' }, output: { win: '', mac: '' }, poster: null,
      exibicoes: [{ id: `e${n}-${k}`, dia: mais(HOJE, Number(n)), hora: '22:30', sessao: 'Sessão Fictícia', inedito: k === 0, trello: null, producao: null }],
    })),
  ),
};

const DESIGNERS = ['Dora Lima', 'Ivo Prado', 'Nina Costa'].map((nome) => ({ nome, email: `${nome.split(' ')[0].toLowerCase()}@exemplo.com` }));
/** A escala da semana: uma sim, uma não, com um plantão (a etiqueta deixa a linha mais alta). */
function semanaDaEscala(segunda, daCasa) {
  const plantao = Math.round((Date.parse(segunda) - Date.parse(SEGUNDA)) / (7 * 86_400_000)) % 2 === 0;
  return {
    ...daCasa, semana: segunda, pessoas: DESIGNERS, padroes: DESIGNERS.map(({ email }) => ({ email, turno: daCasa.turnos[0].id, dias: [1, 2, 3, 4, 5] })),
    excecoes: plantao ? DESIGNERS.map(({ email }) => ({ id: `x-${email}`, email, tipo: 'plantao', de: mais(segunda, 5), ate: mais(segunda, 5), turno: null, horario: '9h às 18h', observacao: '' })) : [],
  };
}

/* ---------- a tela aberta ---------- */

const TELAS = {
  pauta: { raiz: '.pauta-pagina', sanfona: '.pauta-sanfona', titulo: '.titulo-da-pagina' },
  agenda: { raiz: '.secao-trello', sanfona: '.secao-trello .sanfona', titulo: '.titulo-da-agenda' },
  filmes: { endereco: '#/filmes', raiz: '.agenda-filmes', sanfona: '.filmes-dias', titulo: '.titulo-da-agenda' },
  escala: { endereco: '#/configuracao/design', raiz: '.cfg-escala-arte', sanfona: '.cfg-arte-grade', titulo: '.cfg-arte-nav' },
};
// a altura deixa a página com barra de rolagem na semana cheia, como numa tela de verdade
const TAMANHOS = { 1440: 900, 1920: 1000, 1024: 800, 768: 900, 390: 844, 360: 780 };

async function abrir(navegador, s, tela, largura, { atraso = 0, criterio, reduzido = false } = {}) {
  const servidor = { atraso };
  const t = await abrirTela(navegador, s, TELAS[tela].endereco ?? tela, {
    pessoa: CHEFE,
    vocab: { programas: [], redatores: [], editores: [], pauta: [] },
    contexto: { viewport: { width: largura, height: TAMANHOS[largura] }, colorScheme: 'light', reducedMotion: reduzido ? 'reduce' : 'no-preference', ...(largura < 700 ? { hasTouch: true, isMobile: true } : {}) },
    async antes({ ctx, p }) {
      await p.clock.setFixedTime(new Date(`${HOJE}T12:00:00-03:00`));
      await ctx.route('**/api/andamento', (r) => r.fulfill({ json: ANDAMENTO }));
      await ctx.route('**/api/pauta/para-escalar', (r) => r.fulfill({ json: PARA_ESCALAR }));
      await ctx.route(/\/api\/pauta\/semana/, async (r) => {
        if (servidor.atraso) await new Promise((ok) => setTimeout(ok, servidor.atraso));
        const segunda = semanaDe(new URL(r.request().url()).searchParams.get('inicio') || HOJE);
        await r.fulfill({ json: semanaDaPauta(segunda) }).catch(() => undefined);
      });
      if (tela === 'filmes') await ctx.route('**/api/eu', async (r) => r.fulfill({ json: { ...(await (await r.fetch()).json()), filmes: true } }));
      await ctx.route('**/api/filmes/previas', (r) => r.fulfill({ json: [] }));
      await ctx.route('**/api/filmes/agenda', (r) => r.fulfill({ json: FILMES }));
      await ctx.route(/\/api\/escala-da-arte\?/, async (r) => {
        const daCasa = await (await r.fetch()).json();
        if (servidor.atraso) await new Promise((ok) => setTimeout(ok, servidor.atraso));
        await r.fulfill({ json: semanaDaEscala(daCasa.semana, daCasa) }).catch(() => undefined);
      });
    },
  });
  await t.p.locator(TELAS[tela].sanfona).waitFor();
  if (tela === 'escala') await t.p.locator('.cfg-arte-celula').first().waitFor();
  if (criterio) await t.p.locator(`[data-criterio="${criterio}"]`).click();
  if (tela === 'agenda') await t.p.evaluate(() => scrollTo(0, document.querySelector('.secao-trello').getBoundingClientRect().top + scrollY - 8));
  // a estreia dos cards e, na Pauta, a leitura das semanas vizinhas
  await t.p.waitForTimeout(1200 + 2 * atraso);
  return t;
}

/* ---------- a gravação ---------- */

/** As peças que ficam paradas: o nome e como achar cada uma. As dos dias valem pelo lugar na semana (de 1 a 7). */
const PECAS = {
  pauta: {
    'título': '.titulo-da-pagina', 'Montar a pauta': '.pauta-ir-montar', 'interruptor do código': '.pauta-controles .interruptor',
    'texto do resumo': '.pauta-resumo', 'para escalar': '.pauta-para-escalar',
  },
  agenda: {
    'título': '.titulo-da-agenda', 'abas': '.abas-criterio', 'conta': '.secao-trello-conta > :first-child', 'pílula das prioridades': '.secao-trello-conta .cfg-filtro',
    'dias anteriores': '.botao-texto[aria-expanded]', 'sem data': '.semana-avulsa.sem-data',
  },
  filmes: { 'título': '.titulo-da-agenda', 'abas': '[data-forma]' },
  escala: { 'nome da seção': '.cfg-secao-cabeca', 'padrão': '.cfg-tabela-padrao' },
};
/** O que fica embaixo do que muda de altura: vai ao lugar novo num movimento só, sem andar para o lado. */
const embaixo = (tela, largura, nome) => / \d$|^semana$/.test(nome) || (tela === 'pauta' ? nome === 'para escalar' : tela === 'agenda' && (nome === 'sem data' || (nome === 'dias anteriores' && largura < 700)));
const DAS_DUAS = { 'seta ‹': 'button[aria-label="Semana anterior"]', 'período': ':is(.nav-do-tempo b, .cfg-arte-periodo)', 'seta ›': 'button[aria-label="Próxima semana"]', 'voltar para hoje': '.voltar-hoje' };
const DOS_DIAS = { 'seletor do dia': ':is(.sanfona-cab, .sanfona-celula, .coluna-topo)', 'texto do dia': ':is(.sanfona-rotulo, .sanfona-num)', 'coluna do dia': ':is(.sanfona-dia, .coluna)' };

/** Grava, a cada quadro, a caixa de cada peça à vista (na página) e o estado do conteúdo dos dias. */
const GRAVAR = ([raiz, sanfona, pecas, dosDias]) => {
  const q = [];
  window.__quadros = q;
  window.__gravando = true;
  const ler = () => {
    const r = document.querySelector(raiz);
    const caixas = {};
    const por = (nome, e) => {
      if (!e) return;
      const c = getComputedStyle(e);
      if (c.visibility === 'hidden' || c.display === 'none') return;
      const b = e.getBoundingClientRect();
      // do texto, vale onde ele começa: a largura é a do que está escrito
      if (b.width) caixas[nome] = [b.left, b.top + scrollY, /texto|nome/.test(nome) ? 0 : b.width, b.height];
    };
    for (const [nome, sel] of Object.entries(pecas)) por(nome, r?.querySelector(sel));
    // a lupa anda com a janela (a barra do topo é presa): vale o lado
    por('lupa do topo', document.querySelector('.lupa-da-barra'));
    if (caixas['lupa do topo']) caixas['lupa do topo'][1] = 0;
    const s = document.querySelector(sanfona);
    if (s) {
      const b = s.getBoundingClientRect();
      caixas.semana = [b.left, b.top + scrollY, b.width, 0];
      for (const [nome, sel] of Object.entries(dosDias)) [...s.querySelectorAll(sel)].forEach((e, i) => {
        // a altura da coluna é do conteúdo do dia
        por(`${nome} ${i + 1}`, e);
        if (nome === 'coluna do dia' && caixas[`${nome} ${i + 1}`]) caixas[`${nome} ${i + 1}`][3] = 0;
      });
    }
    caixas['página'] = [0, 0, document.body.clientWidth - parseFloat(getComputedStyle(document.body).paddingRight), document.documentElement.scrollHeight];
    const conteudo = [...(s?.querySelectorAll('.pauta-dia-aberto, .pauta-fechado-editores, .agenda-dia-aberto') ?? [])];
    q.push({ t: performance.now(), caixas, dias: [...(s?.querySelectorAll('.sanfona-dia[data-dia], .sanfona-so-o-dia, .coluna, .cfg-arte-dia[data-dia]') ?? [])].map((e) => e.dataset.dia ?? e.getAttribute('aria-label')).join(' '), aberto: s?.querySelector('.sanfona-dia.aberto, .sanfona-so-o-dia')?.dataset.dia ?? '', lendo: !s || (s.matches('.cfg-arte-grade') && !s.querySelector('.cfg-arte-celula')), conteudo: conteudo.length, rolagem: scrollY });
    if (window.__gravando) requestAnimationFrame(ler);
  };
  requestAnimationFrame(ler);
};
const quadrosDe = async (p, tela, agir, { espera = 1100 } = {}) => {
  await p.evaluate(GRAVAR, [TELAS[tela].raiz, TELAS[tela].sanfona, { ...PECAS[tela], ...DAS_DUAS }, DOS_DIAS]);
  await p.waitForTimeout(60);
  await agir();
  await p.waitForTimeout(espera);
  return p.evaluate(() => ((window.__gravando = false), window.__quadros));
};

/** Quanto cada peça andou da caixa de antes (o maior desvio), em quantos movimentos (dois quadros parados separam um do
    outro, e a volta conta outro) e se sumiu da tela. `cresceu`: quanto a altura mudou (o conteúdo, atrás da borda do lugar
    que ainda anima, já tem a dele: ela não conta como movimento). */
function movimentos(quadros) {
  const nomes = new Set(quadros.flatMap((q) => Object.keys(q.caixas)));
  const saida = {};
  for (const nome of nomes) {
    let andou = 0;
    let deLado = 0;
    let cresceu = 0;
    let vezes = 0;
    let parados = 2;
    let antes = null;
    let ultimo = null;
    let lado = [0, 0, 0, 0];
    let quadrosFora = 0;
    for (const { caixas } of quadros) {
      const c = caixas[nome];
      if (!c) {
        if (antes) quadrosFora++;
        continue;
      }
      antes ??= c;
      andou = Math.max(andou, Math.abs(c[0] - antes[0]), Math.abs(c[1] - antes[1]), Math.abs(c[2] - antes[2]));
      deLado = Math.max(deLado, Math.abs(c[0] - antes[0]), Math.abs(c[2] - antes[2]));
      cresceu = Math.max(cresceu, Math.abs(c[3] - antes[3]));
      if (ultimo) {
        const passo = c.slice(0, 3).map((v, i) => (Math.abs(v - ultimo[i]) < 0.3 ? 0 : v - ultimo[i]));
        if (passo.every((v) => !v)) parados++;
        else {
          if (parados >= 2) (vezes++, (lado = [0, 0, 0, 0]));
          else if (passo.some((v, i) => v * lado[i] < 0)) (vezes++, (lado = [0, 0, 0, 0]));
          passo.forEach((v, i) => v && (lado[i] = Math.sign(v)));
          parados = 0;
        }
      }
      ultimo = c;
    }
    saida[nome] = { andou: Math.round(andou * 10) / 10, deLado: Math.round(deLado * 10) / 10, cresceu: Math.round(cresceu * 10) / 10, vezes, quadrosFora };
  }
  return saida;
}
/** As semanas que passaram pela tela, na ordem, sem repetir. */
const semanasNaTela = (quadros) => quadros.map((q) => q.dias).filter((d, i, ds) => d !== ds[i - 1]);

/* ---------- as trocas ---------- */

const seta = (p, sentido) => p.getByRole('button', { name: sentido > 0 ? 'Próxima semana' : 'Semana anterior' }).click();
/** O gesto de lado em cima do título da tela: dois dedos no trackpad ou, no celular, o dedo. */
const gesto = async (p, tela, sentido) => {
  const { x, y } = await centroDe(p, TELAS[tela].titulo);
  if (p.viewportSize().width > 700) return gestoDeLado(p, { x, y }, sentido);
  await dedoDeLado(p, { x: sentido > 0 ? 300 : 80, y }, { x: sentido > 0 ? 80 : 300, y });
};
const TROCAS = {
  'cheia → vazia (seta)': (p) => seta(p, 1),
  'vazia → cruza o ano (seta)': (p) => seta(p, 1),
  // de dentro da página: com a máquina ocupada, os toques do Playwright se espalham
  'três setas para trás, rápido': (p) =>
    p.evaluate(async () => {
      for (let i = 0; i < 3; i++) (document.querySelector('button[aria-label="Semana anterior"]').click(), await new Promise((ok) => setTimeout(ok, 110)));
    }),
  'cheia → cheia nova (seta)': (p) => seta(p, -1),
  'voltar para hoje': (p) => p.locator('.voltar-hoje').click(),
  'gesto para a direita': (p, tela) => gesto(p, tela, 1),
  'gesto para a esquerda': (p, tela) => gesto(p, tela, -1),
  // as setas do teclado: só a Pauta as tem
  'teclado →': (p, tela) => tela === 'pauta' && p.keyboard.press('ArrowRight'),
  'teclado ←': (p, tela) => tela === 'pauta' && p.keyboard.press('ArrowLeft'),
  // o seletor do dia: a Agenda só o tem no celular (no computador, os 7 dias ficam abertos)
  // sem o Playwright rolar até o dia: a rolagem no meio contaria como outro movimento
  'clique num dia': (p, tela) => (tela === 'pauta' || (tela === 'agenda' && p.viewportSize().width < 700)) && p.locator(`${TELAS[tela].sanfona} :is(.sanfona-cab, .sanfona-celula)`).nth(1).evaluate((b) => b.click()),
};

/** Com CASO=expressão, só os casos que batem com ela ("^pauta 1440$"). */
const doCaso = (caso) => new RegExp(process.env.CASO || '').test(caso);

async function medirTudo(navegador, s, arquivo) {
  const casos = [];
  for (const largura of [1440, 1920, 1024, 768, 390, 360]) casos.push(['pauta', largura, {}]);
  casos.push(['pauta', 1440, { atraso: 400 }], ['pauta', 1440, { atraso: 1500 }]);
  for (const largura of [1440, 1920, 1024, 768, 390, 360]) for (const criterio of largura === 1440 ? ['exibicao', 'entrada', 'entrega'] : ['exibicao']) casos.push(['agenda', largura, { criterio }]);
  const medidas = [];
  for (const [tela, largura, o] of casos) {
    const caso = `${tela} ${largura}${o.criterio ? ` ${o.criterio}` : ''}${o.atraso ? ` servidor ${o.atraso} ms` : ''}`;
    if (!doCaso(caso)) continue;
    const t = await abrir(navegador, s, tela, largura, o);
    for (const [nome, agir] of Object.entries(TROCAS)) {
      const quadros = await quadrosDe(t.p, tela, () => agir(t.p, tela), { espera: 1100 + 2 * (o.atraso ?? 0) });
      const m = movimentos(quadros);
      medidas.push({ caso, troca: nome, pecas: m, semanas: semanasNaTela(quadros).length - 1, ...(process.env.CRU ? { cru: quadros.map((q) => [Math.round(q.t), q.rolagem, q.caixas['título'], q.caixas['seta ‹']]) } : {}), lendo: quadros.filter((q) => q.lendo).length, quadros: quadros.length });
      const mexeu = Object.entries(m).filter(([, x]) => x.andou > 1 || x.quadrosFora);
      console.log(`${caso} · ${nome}: ${mexeu.length} peças fora do lugar${mexeu.length ? ` (a maior: ${mexeu.sort((a, b) => b[1].andou - a[1].andou)[0].map((x) => (typeof x === 'string' ? x : `${x.andou} px, ${x.vezes}x`)).join(' ')})` : ''}`);
    }
    await t.fechar({ conferir: false });
    writeFileSync(arquivo, JSON.stringify(medidas, null, 1));
  }
}

/* ---------- a conferência ---------- */

const meioDe = ([, y, , altura]) => y + altura / 2;
/** Por onde a peça passou, com o instante de cada mudança: "0 ms: 32 412 1361 0, rolagem 0 → 380 ms: …". */
const trilhaDe = (quadros, nome) =>
  quadros
    .filter((q) => q.caixas[nome])
    .map((q) => [Math.round(q.t - quadros[0].t), `${q.caixas[nome].map(Math.round).join(' ')}, rolagem ${Math.round(q.rolagem)}`])
    .filter(([, c], i, tudo) => c !== tudo[i - 1]?.[1])
    .map(([t, c]) => `${t} ms: ${c}`)
    .join(' → ');
/** O que esta troca tirou do lugar, em texto. */
function foraDoLugar(quadros, { tela, largura, menos = () => false, semanas: quantas = 1 }) {
  const erros = [];
  for (const [nome, m] of Object.entries(movimentos(quadros))) {
    // a barra da página acompanha o conteúdo dos dias, mas não aparece nem some; o "voltar para hoje" aparece e some no
    // lugar dele
    if (nome === 'página') {
      if (m.deLado) erros.push(`a barra de rolagem mexeu na largura da página (${m.deLado} px)`);
      continue;
    }
    if (menos(nome)) continue;
    if (nome !== 'voltar para hoje' && m.quadrosFora) erros.push(`${nome}: sumiu em ${m.quadrosFora} quadros`);
    if (embaixo(tela, largura, nome)) {
      if (m.deLado > 1) erros.push(`${nome}: andou ${m.deLado} px para o lado`);
    } else if (m.andou > 1 || m.cresceu > 1) erros.push(`${nome}: andou ${m.andou} px e mudou ${m.cresceu} px de altura`);
    // sem movimento, cada semana que passa leva o que está embaixo ao lugar dela
    if (m.vezes > quantas) erros.push(`${nome}: ${m.vezes} movimentos (${trilhaDe(quadros, nome)})`);
  }
  // na mesma linha, nada encosta no vizinho nem passa da borda da semana
  const { semana, ...caixas } = quadros.at(-1).caixas;
  const daLinha = ['conta', 'pílula das prioridades', 'voltar para hoje', 'dias anteriores', 'seta ‹', 'período', 'seta ›'].filter((n) => caixas[n]);
  for (const a of daLinha) for (const b of daLinha) if (a !== b && Math.abs(meioDe(caixas[a]) - meioDe(caixas[b])) < 12 && caixas[a][0] <= caixas[b][0] && caixas[a][0] + caixas[a][2] > caixas[b][0] + 1) erros.push(`${a} por cima de ${b}`);
  const voltar = caixas['voltar para hoje'];
  if (semana && voltar && voltar[0] + voltar[2] > semana[0] + semana[2] + 1) erros.push('voltar para hoje: passa da borda');
  const semanas = semanasNaTela(quadros);
  if (semanas.length - 1 > quantas) erros.push(`passaram ${semanas.length - 1} semanas pela tela`);
  if (quadros.some((q) => q.lendo)) erros.push('a semana saiu da tela');
  return erros;
}
function conferir(falhas, nome, quadros, o) {
  dizer(falhas, nome, foraDoLugar(quadros, o));
}
function dizer(falhas, nome, erros) {
  console.log(`${erros.length ? 'FALHOU' : 'ok'} · ${nome}`);
  for (const e of erros.slice(0, 6)) console.log(`    ${e}`);
  if (erros.length) falhas.push(nome);
}

/** O branco que a troca deixou: quanto a página encolhe com os lugares guardados na altura do conteúdo. */
const brancoQueFicou = (p) =>
  p.evaluate(() => {
    const altura = () => document.documentElement.scrollHeight;
    const antes = altura();
    const solto = document.createElement('style');
    solto.textContent = '.lugar-guardado { height: auto !important; min-height: 0 !important; } .pauta-corpo .sanfona { min-height: 0 !important; }';
    document.head.append(solto);
    const branco = antes - altura();
    solto.remove();
    return branco > 1 ? [`${branco} px de branco depois de assentar`] : [];
  });

/** A página rolada: a primeira peça à vista na janela, mesmo que só em parte (a seta, a "Minha pauta" ou a semana), fica onde
    está. Sem a seta à vista, ela pode ir ao lugar novo com o que muda em cima dela, desde que a página não role junto. */
function pulouNaJanela(quadros) {
  const naJanela = (q, nome) => q.caixas[nome] && q.caixas[nome][1] - q.rolagem;
  const maior = (v) => Math.round(Math.max(...v.map((y) => Math.abs(y - v[0]))));
  const primeira = ['seta ›', 'Minha pauta', 'semana'].find((nome) => naJanela(quadros[0], nome) + quadros[0].caixas[nome]?.[3] > 0);
  const rolagens = quadros.map((q) => q.rolagem);
  const rolou = maior(rolagens) > 1;
  const andou = primeira ? maior(quadros.map((q) => naJanela(q, primeira))) : 0;
  if (andou > 1 && (rolou || primeira === 'seta ›')) return [`${primeira}: andou ${andou} px na janela, com a rolagem de ${rolagens[0]} a ${rolagens.at(-1)} (${trilhaDe(quadros, primeira)})`];
  return primeira === 'seta ›' && rolou ? [`a rolagem foi de ${rolagens[0]} a ${rolagens.at(-1)}`] : [];
}
/** O toque sem o Playwright rolar a página até o botão. */
const tocar = (p, sentido) => p.evaluate((nome) => document.querySelector(`button[aria-label="${nome}"]`).click(), sentido > 0 ? 'Próxima semana' : 'Semana anterior');

/** Numa janela baixa, com a página rolada, trocando pela seta, pelo teclado e pelo gesto. Com a seta à vista, nada sai do
    lugar em quadro nenhum. Com ela fora da janela, a semana nova aparece do começo, e o cabeçalho dos dias, preso no alto, não
    anda. Nos dois casos, a semana que tem claquete mostra ao menos uma, ou o começo do dia aberto. */
async function conferirOCabecalhoPreso(falhas, p, caso) {
  const era = p.viewportSize();
  await p.setViewportSize({ width: era.width, height: 600 });
  const modos = [['a seta', (n) => p.evaluate((n) => document.querySelector(`button[aria-label="${n > 0 ? 'Próxima semana' : 'Semana anterior'}"]`).click(), n)], ['o teclado', (n) => p.keyboard.press(n > 0 ? 'ArrowRight' : 'ArrowLeft')], ['o gesto', (n) => (era.width > 700 ? gestoDeLado(p, { x: era.width / 2, y: 300 }, n) : dedoDeLado(p, { x: n > 0 ? 300 : 80, y: 300 }, { x: n > 0 ? 80 : 300, y: 300 }))]];
  // os dois dedos do gesto também descem a página um pouco (gestoDeLado)
  const folga = (modo) => (modo === 'o gesto' && era.width > 700 ? 10 : 1);
  for (const [modo, trocar] of modos)
    for (const setaAVista of [true, false])
      for (const n of [1, -1]) {
        await p.evaluate((aVista) => {
          scrollTo(0, 0);
          scrollTo(0, aVista ? document.querySelector('.semana-setas').getBoundingClientRect().top - 12 : document.documentElement.scrollHeight);
        }, setaAVista);
        await p.waitForTimeout(150);
        await p.evaluate(() => {
          const ler = () => ({ cabecalho: document.querySelector('.sanfona-cab-preso, .sanfona-seletor, .sanfona-tablet > .sanfona-celula').getBoundingClientRect().top, seta: document.querySelector('.semana-setas').getBoundingClientRect(), y: scrollY });
          const antes = ler();
          const m = (window.medidas = { aVista: antes.seta.bottom > 0 && antes.seta.top < innerHeight, preso: document.querySelector('.sanfona').getBoundingClientRect().top < 0, cabecalho: 0, seta: 0, rolou: 0, ligada: true, semana: document.querySelector('.sanfona [data-coluna-dia]').dataset.colunaDia });
          const olhar = () => {
            const v = ler();
            m.cabecalho = Math.max(m.cabecalho, Math.abs(v.cabecalho - antes.cabecalho));
            m.seta = Math.max(m.seta, Math.abs(v.seta.top - antes.seta.top));
            m.rolou = Math.max(m.rolou, Math.abs(v.y - antes.y));
            if (m.ligada) requestAnimationFrame(olhar);
          };
          requestAnimationFrame(olhar);
        });
        await trocar(n);
        await p.waitForTimeout(1500);
        const m = await p.evaluate(() => {
          window.medidas.ligada = false;
          const pe = document.querySelector('.sanfona-cab-preso, .sanfona-seletor, .sanfona-tablet > .sanfona-celula').getBoundingClientRect().bottom;
          const itens = [...document.querySelectorAll('.sanfona .pauta-item')].map((e) => e.getBoundingClientRect()).filter((r) => r.height);
          const comeco = document.querySelector('.sanfona-aberto').getBoundingClientRect().top;
          return { ...window.medidas, trocou: document.querySelector('.sanfona [data-coluna-dia]').dataset.colunaDia !== window.medidas.semana, topo: document.querySelector('.sanfona').getBoundingClientRect().top, vazia: (comeco < pe - 10 || comeco > innerHeight - 40) && !itens.some((r) => r.bottom > pe + 10 && r.top < innerHeight - 10) };
        });
        const nome = `${caso} · rolada, com ${modo} (${n}), a seta ${setaAVista ? 'à vista' : 'fora da janela'}`;
        const ruins = [];
        if (!m.trocou) ruins.push('a semana não trocou');
        if (m.vazia) ruins.push('nenhuma claquete à vista');
        if (m.aVista && Math.max(m.cabecalho, m.seta, m.rolou) > folga(modo)) ruins.push(`o cabeçalho andou ${Math.round(m.cabecalho)} px, a seta ${Math.round(m.seta)} e a página ${Math.round(m.rolou)}`);
        if (!m.aVista && m.preso && (m.cabecalho > 1 || Math.abs(m.topo) > folga(modo))) ruins.push(`o cabeçalho andou ${Math.round(m.cabecalho)} px, e a semana ficou em ${Math.round(m.topo)}`);
        dizer(falhas, nome, ruins);
        // quem rola para cima solta a altura que segurava a página, sem salto: a página anda só o que a pessoa rolou
        const salto = await p.evaluate(async () => {
          let maior = 0;
          while (scrollY > 0) {
            const [y, topo] = [scrollY, document.querySelector('.sanfona').getBoundingClientRect().top];
            const passo = Math.min(120, y);
            scrollBy({ top: -passo, behavior: 'instant' });
            for (let i = 0; i < 2; i++) await new Promise((ok) => requestAnimationFrame(ok));
            maior = Math.max(maior, Math.abs(y - passo - scrollY), Math.abs(document.querySelector('.sanfona').getBoundingClientRect().top - topo - passo));
          }
          return maior;
        });
        dizer(falhas, `${nome}, rolando para cima`, [...(salto > 1 ? [`a página saltou ${Math.round(salto)} px`] : []), ...(await brancoQueFicou(p))]);
      }
  await p.setViewportSize(era);
  await p.evaluate(() => scrollTo(0, 0));
}

async function conferirRolada(falhas, t, tela, caso, espera) {
  const { p } = t;
  for (const [onde, parte] of [['no topo', 0], ['no meio', 0.5], ['no fim', 1]]) {
    for (const [nome, agir] of [['cheia → vazia', () => tocar(p, 1)], ['vazia → cheia', () => tocar(p, -1)], ['três para trás', () => TROCAS['três setas para trás, rápido'](p)], ['pouca → muita', () => tocar(p, 1)], ['duas para a frente', async () => { for (let i = 0; i < 2; i++) await tocar(p, 1); }]]) {
      await p.evaluate((parte) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * parte), parte);
      await p.waitForTimeout(150);
      dizer(falhas, `${caso} · rolada ${onde}, ${nome}`, pulouNaJanela(await quadrosDe(p, tela, agir, { espera })));
    }
    await p.evaluate(() => scrollTo(0, 0));
    await p.waitForTimeout(150);
    dizer(falhas, `${caso} · de volta ao alto`, await brancoQueFicou(p));
  }
  if (tela === 'pauta') await conferirOCabecalhoPreso(falhas, p, caso);
}

async function conferirTudo(navegador, s) {
  const falhas = [];
  const daPauta = [[1440, {}], [1024, {}], [768, {}], [390, {}], [360, {}], [1440, { atraso: 1500 }], [1440, { reduzido: true }]];
  const daAgenda = [[1440, { criterio: 'exibicao' }], [1440, { criterio: 'entrada' }], [768, { criterio: 'exibicao' }], [390, { criterio: 'exibicao' }], [360, { criterio: 'exibicao' }]];
  const casos = [
    ...daPauta.map(([l, o]) => ['pauta', l, o]),
    ...daAgenda.map(([l, o]) => ['agenda', l, o]),
    ...[1440, 768, 390, 360].map((l) => ['filmes', l, {}]),
    ...[1440, 768, 390].flatMap((l) => [['escala', l, {}], ['escala', l, { atraso: 700 }]]),
  ];
  for (const [tela, largura, o] of casos) {
    const caso = `${tela} ${largura}${o.criterio ? ` ${o.criterio}` : ''}${o.atraso ? ' servidor lento' : ''}${o.reduzido ? ' movimento reduzido' : ''}`;
    if (!doCaso(caso)) continue;
    const t = await abrir(navegador, s, tela, largura, o);
    const espera = 1100 + 2 * (o.atraso ?? 0);
    const onde = { tela, largura };
    if (tela === 'escala') {
      // a seta segurada por semanas que ainda não chegaram
      const segurar = () => t.p.evaluate(async () => {
        for (let i = 0; i < 8; i++) (document.querySelector('button[aria-label="Próxima semana"]').click(), await new Promise((ok) => setTimeout(ok, 60)));
      });
      await t.p.locator('button[aria-label="Próxima semana"]').evaluate((b) => b.scrollIntoView({ block: 'center' }));
      const quadros = await quadrosDe(t.p, tela, segurar, { espera: espera + 600 });
      conferir(falhas, `${caso} · segurando a seta`, quadros, onde);
      dizer(falhas, `${caso} · segurando a seta, a página`, pulouNaJanela(quadros));
    }
    for (const n of [1, 1, -1, -1, -1, -1, -1, 1]) {
      conferir(falhas, `${caso} · a primeira volta (${n})`, await quadrosDe(t.p, tela, () => seta(t.p, n), { espera }), onde);
      dizer(falhas, `${caso} · o branco (${n})`, await brancoQueFicou(t.p));
    }
    if (o.atraso) conferir(falhas, `${caso} · três setas até uma semana não lida`, await quadrosDe(t.p, tela, () => TROCAS['três setas para trás, rápido'](t.p), { espera }), onde);
    await t.p.locator('.voltar-hoje').click();
    await t.p.waitForTimeout(espera);
    if (tela === 'pauta') await conferirRolada(falhas, t, tela, caso, espera);
    for (const [nome, agir] of Object.entries(TROCAS)) {
      // o dia escolhido abre a coluna dele: aí quem não anda é o resto da tela
      const menos = nome === 'clique num dia' ? (peca) => / \d$/.test(peca) : undefined;
      // sem movimento, cada toque troca na hora
      const semanas = o.reduzido && nome.startsWith('três') ? 3 : 1;
      conferir(falhas, `${caso} · ${nome}`, await quadrosDe(t.p, tela, () => agir(t.p, tela), { espera }), { ...onde, menos, semanas });
    }
    await t.fechar({ conferir: false });
  }
  await semearMontar(s);
  await conferirMontar(navegador, s, falhas);
  assert.deepEqual(falhas, [], 'trocas que tiraram peças do lugar');
}

/* ---------- o Montar a pauta ---------- */

const CHEIO = '2026-12-18';
const VAZIO = '2026-12-19';
const OUTRO = '2026-12-20';
const NA_OUTRA_SEMANA = mais(CHEIO, 7);
const comoChefe = { 'content-type': 'application/json', 'cf-access-authenticated-user-email': CHEFE };
const noServidor = async (s, dia) => {
  const { posicoes, recado } = await (await fetch(`${s.api}/montar-pauta?dia=${dia}`, { headers: comoChefe })).json();
  return JSON.stringify({ posicoes, recado: recado ?? '' });
};
async function semearMontar(s) {
  const posicao = (dia, k) => ({ id: `${dia}-p${k}`, turno: ['madrugada', 'tarde'][k % 2], editor: EDITORES[k % 3][0], ilha: '', horario: '14h às 23h', demandas: Array.from({ length: 4 }, (_, d) => ({ id: `${dia}-d${k}-${d}`, texto: `Atração ${'ABCDEFGH'[k]}${d + 1} ${diaMes(dia)}` })), avisos: [] });
  for (const [dia, n, recado] of [[CHEIO, 6, 'Reunião geral às 10h'], [OUTRO, 2, ''], [NA_OUTRA_SEMANA, 5, 'Plantão de fim de ano']]) {
    const r = await fetch(`${s.api}/montar-pauta?dia=${dia}`, { method: 'PUT', headers: comoChefe, body: JSON.stringify({ posicoes: Array.from({ length: n }, (_, k) => posicao(dia, k)), recado }) });
    assert.equal(r.status, 200, `semear o dia ${dia}`);
  }
}
/** O Montar em `dia`. `t.escritas`: o que a tela mandou gravar, com o dia de cada uma; `t.atraso`: a demora de cada leitura. */
async function abrirMontar(navegador, s, dia, largura, { atraso = 0, reduzido = false } = {}) {
  const escritas = [];
  const espera = { atraso };
  const t = await abrirTela(navegador, s, `#/pauta/montar/${dia}`, {
    pessoa: CHEFE,
    vocab: { programas: [], redatores: [], editores: [], pauta: [] },
    contexto: { viewport: { width: largura, height: TAMANHOS[largura] }, colorScheme: 'light', reducedMotion: reduzido ? 'reduce' : 'no-preference', ...(largura < 700 ? { hasTouch: true, isMobile: true } : {}) },
    async antes({ ctx, p }) {
      await p.clock.setFixedTime(new Date(`${HOJE}T12:00:00-03:00`));
      await ctx.route(/\/api\/montar-pauta/, async (r) => {
        const u = new URL(r.request().url());
        const doDia = u.searchParams.get('dia');
        if (r.request().method() !== 'GET') escritas.push({ dia: doDia, acao: u.pathname.split('/montar-pauta')[1], corpo: r.request().postData() ?? '' });
        else if (espera.atraso) await new Promise((ok) => setTimeout(ok, espera.atraso));
        if (u.pathname.endsWith('/claquetes')) return r.fulfill({ json: { dia: doDia, claquetes: PARA_ESCALAR.claquetes, producoesDoDia: [], deFora: [] } }).catch(() => undefined);
        await r.continue().catch(() => undefined);
      });
    },
  });
  await t.p.locator('.montar-corpo').waitFor();
  await t.p.waitForTimeout(1000 + 2 * atraso);
  return Object.assign(t, { escritas, espera });
}
/** Grava, a cada quadro, se o dia está na tela, onde a página está rolada e onde estão as setas. */
const GRAVAR_O_MONTAR = () => {
  const q = (window.__quadros = []);
  window.__gravando = true;
  const ler = () => {
    const corpo = document.querySelector('.montar-corpo');
    const seta = document.querySelector('.seletor-de-dias [aria-label="Próxima semana"]');
    q.push({ t: performance.now(), corpo: !!corpo, fim: corpo ? corpo.getBoundingClientRect().bottom : 0, rolagem: scrollY, seta: seta ? seta.getBoundingClientRect().top : -1, setas: ['Semana anterior', 'Próxima semana'].map((n) => Math.round(document.querySelector(`.seletor-de-dias [aria-label="${n}"]`)?.getBoundingClientRect().left ?? -1)).join(' e '), pagina: document.documentElement.scrollHeight, largura: document.body.clientWidth - parseFloat(getComputedStyle(document.body).paddingRight) });
    if (window.__gravando) requestAnimationFrame(ler);
  };
  requestAnimationFrame(ler);
};
const abaDoDia = (p, dia) => p.locator(`.seletor-de-dias [data-dia="${dia}"]`);

async function conferirMontar(navegador, s, falhas) {
  const casos = [[1440, {}], [768, {}], [390, {}], [1440, { atraso: 900 }], [390, { atraso: 900 }], [1440, { reduzido: true }]];
  for (const [largura, o] of casos) {
    const caso = `montar ${largura}${o.atraso ? ' servidor lento' : ''}${o.reduzido ? ' movimento reduzido' : ''}`;
    if (!doCaso(caso)) continue;
    const t = await abrirMontar(navegador, s, CHEIO, largura, o);
    const { p } = t;
    for (const parte of [0, 0.4, 1]) {
      for (const [nome, agir] of [
        ['cheio → vazio', () => abaDoDia(p, VAZIO).evaluate((b) => b.click())],
        ['vazio → pouco', () => abaDoDia(p, OUTRO).evaluate((b) => b.click())],
        ['pouco → cheio', () => abaDoDia(p, CHEIO).evaluate((b) => b.click())],
        ['a semana seguinte', () => tocar(p, 1)],
        ['a semana de antes', () => tocar(p, -1)],
      ]) {
        await p.evaluate((parte) => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * parte), parte);
        await p.waitForTimeout(150);
        await p.evaluate(GRAVAR_O_MONTAR);
        await p.waitForTimeout(60);
        await agir();
        await p.waitForTimeout(1100 + 3 * (o.atraso ?? 0));
        const quadros = await p.evaluate(() => ((window.__gravando = false), window.__quadros));
        const [antes, depois] = [quadros[0], quadros.at(-1)];
        const erros = [];
        const vazios = quadros.filter((q) => !q.corpo).length;
        if (vazios) erros.push(`a página ficou sem o dia em ${vazios} quadros`);
        const menor = Math.min(...quadros.map((q) => q.pagina));
        if (menor < Math.min(antes.pagina, depois.pagina) - 1) erros.push(`a página encolheu a ${menor} px (de ${antes.pagina} para ${depois.pagina})`);
        // com as setas à vista, nada rola; abaixo delas, a página só sobe quando o dia novo acaba antes da janela
        const rolagens = quadros.map((q) => q.rolagem);
        const naJanela = quadros.map((q) => q.seta);
        const naPagina = quadros.map((q) => q.seta + q.rolagem);
        const faixa = (v) => [Math.min(...v), Math.max(...v)].map(Math.round);
        const andou = (v) => Math.max(...v) - Math.min(...v) > 1;
        if (new Set(quadros.map((q) => q.setas)).size > 1) erros.push(`as setas andaram de lado: ${[...new Set(quadros.map((q) => q.setas))].join(', ')}`);
        if (andou(naPagina)) erros.push(`as setas andaram de ${faixa(naPagina).join(' a ')} na página`);
        if (antes.seta >= 0 && andou(naJanela)) erros.push(`as setas andaram de ${faixa(naJanela).join(' a ')} na janela`);
        if (Math.max(...rolagens) > antes.rolagem + 1 || (antes.fim > 0 && depois.fim <= 0) || (depois.rolagem < antes.rolagem - 1 && depois.rolagem + TAMANHOS[largura] < depois.pagina - 2)) erros.push(`a rolagem foi de ${antes.rolagem} a ${depois.rolagem} (o dia acaba a ${Math.round(depois.fim)} px da janela)`);
        if (quadros.some((q) => q.largura !== antes.largura)) erros.push('a barra de rolagem mexeu na largura da página');
        dizer(falhas, `${caso} · rolada ${parte}, ${nome}`, erros);
      }
    }
    await t.fechar({ conferir: false });
  }
  if (doCaso('montar no meio da troca')) await conferirNoMeioDaTroca(navegador, s, falhas);
  if (doCaso('montar na conferência')) await conferirAVistaNaTroca(navegador, s, falhas);
  if (doCaso('montar que não gravou')) await conferirONaoGravado(navegador, s, falhas);
  if (doCaso('montar que saiu sem gravar')) await conferirASaidaSemGravar(navegador, s, falhas);
}

/** Com o servidor lento, o dia de antes ainda está na tela: nada dele se edita, se arrasta nem se grava no dia errado. */
async function conferirNoMeioDaTroca(navegador, s, falhas) {
  const dias = [CHEIO, VAZIO, OUTRO, NA_OUTRA_SEMANA];
  const t = await abrirMontar(navegador, s, CHEIO, 1440, { atraso: 1500 });
  const { p, escritas } = t;
  const chegar = (dia) => p.locator(`.seletor-de-dias [data-dia="${dia}"][aria-selected="true"]`).waitFor().then(() => p.locator('.parado-na-troca[inert]').first().waitFor({ state: 'detached' }));
  const voltarAoCheio = async () => {
    await p.evaluate((d) => (location.hash = `#/pauta/montar/${d}`), CHEIO);
    await chegar(CHEIO);
    await p.waitForTimeout(900);
    escritas.length = 0;
  };
  const guardar = () => Promise.all(dias.map((d) => noServidor(s, d)));
  /** Nada foi gravado, e os dias do servidor continuam como estavam. */
  const conferirNada = async (nome, antes) => {
    await p.waitForTimeout(1200);
    const depois = await guardar();
    dizer(falhas, `montar no meio da troca · ${nome}`, [
      ...escritas.map((e) => `gravou em ${e.dia}${e.acao}: ${e.corpo.slice(0, 80)}`),
      ...dias.filter((_, i) => antes[i] !== depois[i]).map((d) => `o dia ${d} mudou no servidor`),
    ]);
  };
  const antes = await guardar();
  const mais1 = p.locator('.montar-turno').first().getByRole('button', { name: /^Nova posição na/ });
  const recado = p.locator('[data-campo="recado"]');
  const { x, y } = await centroDe(p, '.montar-recado textarea');
  const botao = await mais1.boundingBox();

  await abaDoDia(p, OUTRO).click();
  await p.mouse.click(botao.x + botao.width / 2, botao.y + botao.height / 2);
  await mais1.evaluate((b) => b.focus());
  await p.keyboard.press('Enter');
  await chegar(OUTRO);
  await conferirNada('clicar em "+ posição"', antes);

  await voltarAoCheio();
  await abaDoDia(p, OUTRO).click();
  await p.mouse.click(x, y);
  await recado.evaluate((c) => c.focus());
  await p.keyboard.type('texto do dia errado');
  await chegar(OUTRO);
  assert.equal(await recado.count(), 0, 'o dia que chegou não tem recado: o campo é só o "+ recado"');
  await conferirNada('digitar no recado', antes);

  // o arrasto que vinha é largado: soltar no meio da troca, e soltar com o outro dia já na tela
  for (const [nome, quando] of [['no meio', () => undefined], ['com o outro dia na tela', () => chegar(NA_OUTRA_SEMANA)]]) {
    await voltarAoCheio();
    const alca = p.locator('.montar-demanda .arrasto-alca').first();
    await alca.scrollIntoViewIfNeeded();
    const de = await alca.boundingBox();
    const para = await p.locator('.montar-celula').nth(1).boundingBox();
    await p.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
    await p.mouse.down();
    await p.mouse.move(para.x + 60, para.y + 60, { steps: 6 });
    assert.equal(await p.locator('.arrasto-fantasma').count(), 1, 'a claquete está sendo arrastada');
    await p.keyboard.press('ArrowRight');
    await p.locator('.arrasto-fantasma').waitFor({ state: 'detached', timeout: 1000 });
    await quando();
    await p.mouse.move(para.x + 70, para.y + 70, { steps: 3 });
    await p.mouse.up();
    await chegar(NA_OUTRA_SEMANA);
    await conferirNada(`soltar uma claquete ${nome}`, antes);
  }

  // o que foi digitado antes do toque vai para o dia dele, e as setas somam a partir do dia pedido
  await voltarAoCheio();
  await recado.fill('recado de antes do toque');
  for (let i = 0; i < 3; i++) await tocar(p, 1);
  await chegar(mais(CHEIO, 21));
  await p.waitForTimeout(900);
  const [doCheio, ...outros] = await guardar();
  dizer(falhas, 'montar no meio da troca · o digitado antes do toque, e três setas', [
    ...(doCheio.includes('recado de antes do toque') ? [] : ['o recado não foi gravado no dia dele']),
    ...outros.flatMap((d, i) => (d === antes[i + 1] ? [] : [`o dia ${dias[i + 1]} mudou no servidor`])),
    ...(escritas.every((e) => e.dia === CHEIO) ? [] : ['gravou em outro dia']),
  ]);
  assert.deepEqual(t.erros, []);
  await t.fechar({ conferir: false });
}

/** O servidor não grava (recusa na hora ou cai no meio do envio): a tela não sai do dia com o que foi digitado só nela, por
    onde quer que a pessoa troque de dia, nunca diz que guardou, e grava no dia certo quando ele volta. */
async function conferirONaoGravado(navegador, s, falhas) {
  const caminhos = {
    'pela pastilha': (p, dia) => abaDoDia(p, dia).click(),
    'pelo endereço': (p, dia) => p.evaluate((d) => (location.hash = `#/pauta/montar/${d}`), dia),
    'pelo voltar do navegador': (p) => p.goBack(),
  };
  let vez = 0;
  for (const [queda, atraso] of [['recusa na hora', 0], ['queda no meio do envio', 900]]) {
    for (const [por, irPara] of Object.entries(caminhos)) {
      vez++;
      // o voltar do navegador leva ao dia vazio, de onde a pessoa veio
      const { p, fechar } = await abrirMontar(navegador, s, VAZIO, 1440);
      await abaDoDia(p, OUTRO).click();
      await p.locator('.montar-celula').first().waitFor();
      await p.waitForTimeout(900);
      const fora = await noServidor(s, VAZIO);
      let caido = true;
      let chegaram = 0;
      await p.context().route(/\/api\/montar-pauta\?/, async (r) => {
        if (r.request().method() !== 'PUT' || !caido) return r.fallback();
        chegaram++;
        await new Promise((ok) => setTimeout(ok, atraso));
        return atraso ? r.abort() : r.fulfill({ status: 500, json: { erro: 'fora do ar' } });
      });
      const texto = `recado ${vez} que não gravou`;
      const horarioNovo = `7h às ${15 + vez}h`;
      const recado = p.locator('[data-campo="recado"]');
      if (!(await recado.count())) await p.getByRole('button', { name: '+ recado' }).click();
      await recado.fill(texto);
      const horario = p.locator('.montar-celula [data-campo="horario"]').first();
      await horario.fill(horarioNovo);
      // no meio do envio: o pedido já saiu quando a pessoa troca de dia
      if (atraso) for (let n = 0; n < 60 && !chegaram; n++) await p.waitForTimeout(50);
      await irPara(p, VAZIO);
      const erros = [];
      const aviso = p.getByRole('alert').filter({ hasText: 'Não consegui gravar domingo, 20 de dezembro' });
      await aviso.waitFor({ timeout: 8000 }).catch(() => erros.push('trocou de dia sem dizer que não gravou'));
      if (await p.locator('.estado-guardado[data-gravacao="guardado"]').count()) erros.push('diz "guardado" sem ter guardado');
      if ((await noServidor(s, VAZIO)) !== fora) erros.push('o dia vazio mudou');
      // de volta ao dia, o que foi digitado está lá, e a tela diz que não gravou
      await abaDoDia(p, OUTRO).click();
      await p.locator('.montar-celula').first().waitFor();
      await p.waitForTimeout(300 + 2 * atraso);
      if ((await recado.inputValue().catch(() => '')) !== texto) erros.push('o recado sumiu da tela');
      if ((await horario.inputValue()) !== horarioNovo) erros.push(`de volta ao dia, o horário está "${await horario.inputValue()}"`);
      if (await p.locator('.estado-guardado[data-gravacao="guardado"]').count()) erros.push('de volta ao dia, diz "guardado" sem ter guardado');
      // o servidor volta: a troca grava antes, no dia certo
      caido = false;
      await abaDoDia(p, VAZIO).click();
      await p.locator('.dia-vazio').waitFor();
      const gravado = await noServidor(s, OUTRO);
      if (!gravado.includes(texto) || !gravado.includes(horarioNovo)) erros.push('com o servidor de volta, a mudança não foi gravada no dia dela');
      if ((await noServidor(s, VAZIO)) !== fora) erros.push('a mudança foi parar no dia vazio');
      dizer(falhas, `montar que não gravou: ${queda}, ${por}`, erros);
      await fechar({ conferir: false });
    }
  }
}

/** Sair do Montar para outra tela com o servidor sem gravar: a caixinha diz que não gravou, em qualquer tela, e a mudança
    grava sozinha quando ele volta, ou reaparece ao abrir o dia. A ação da coluna que caiu depois da saída também avisa. */
async function conferirASaidaSemGravar(navegador, s, falhas) {
  const saidas = {
    'pelo voltar': (p) => p.getByRole('button', { name: 'Pauta', exact: true }).first().click(),
    'pelo endereço': (p) => p.evaluate(() => (location.hash = '#/hoje')),
  };
  let vez = 0;
  for (const [queda, atraso] of [['recusa na hora', 0], ['queda no meio do envio', 900]]) {
    for (const [por, sair] of Object.entries(saidas)) {
      for (const volta of ['sozinha', 'ao abrir o dia', 'ao recarregar']) {
        vez++;
        const { p, fechar } = await abrirMontar(navegador, s, OUTRO, 1440);
        let caido = true;
        let chegaram = 0;
        await p.context().route(/\/api\/montar-pauta\?/, async (r) => {
          if (r.request().method() !== 'PUT' || !caido) return r.fallback();
          chegaram++;
          await new Promise((ok) => setTimeout(ok, atraso));
          return atraso ? r.abort() : r.fulfill({ status: 500, json: { erro: 'fora do ar' } });
        });
        const texto = `recado ${vez} de quem saiu`;
        const recado = p.locator('[data-campo="recado"]');
        if (!(await recado.count())) await p.getByRole('button', { name: '+ recado' }).click();
        await recado.fill(texto);
        if (atraso) for (let n = 0; n < 60 && !chegaram; n++) await p.waitForTimeout(50);
        await sair(p);
        const erros = [];
        await p.locator('.montar-pauta').waitFor({ state: 'detached' });
        const caixinha = p.locator('.desfazer').filter({ hasText: 'Não consegui gravar domingo, 20 de dezembro' });
        await caixinha.waitFor({ timeout: 8000 }).catch(() => erros.push('saiu sem dizer que não gravou'));
        if ((await noServidor(s, OUTRO)).includes(texto)) erros.push('o servidor caído gravou');
        if (volta === 'sozinha') {
          caido = false;
          await p.evaluate(() => window.dispatchEvent(new Event('online')));
          await caixinha.waitFor({ state: 'detached', timeout: 8000 }).catch(() => erros.push('a caixinha ficou depois de gravar'));
        } else {
          if (volta === 'ao recarregar') {
            await p.reload();
            await caixinha.waitFor({ timeout: 8000 }).catch(() => erros.push('recarregou sem dizer que não gravou'));
          }
          await caixinha.getByRole('button', { name: 'Abrir o dia' }).click({ timeout: 5000 }).catch(() => erros.push('sem o "Abrir o dia"'));
          await recado.waitFor({ timeout: 8000 }).catch(() => undefined);
          if ((await recado.inputValue({ timeout: 1000 }).catch(() => '')) !== texto) erros.push('de volta ao dia, a mudança não está na tela');
          const naTela = p.locator('.montar-erro').filter({ hasText: 'Não consegui gravar' });
          await naTela.waitFor({ timeout: 8000 }).catch(() => erros.push('de volta ao dia, não diz que não gravou'));
          await caixinha.waitFor({ state: 'detached', timeout: 2000 }).catch(() => erros.push('a caixinha ficou por cima do dia aberto'));
          caido = false;
          await naTela.getByRole('button', { name: 'tentar de novo' }).click({ timeout: 2000 }).catch(() => undefined);
          await naTela.waitFor({ state: 'detached', timeout: 8000 }).catch(() => erros.push('o aviso ficou depois de gravar'));
        }
        if (!(await noServidor(s, OUTRO)).includes(texto)) erros.push('com o servidor de volta, a mudança não foi gravada');
        dizer(falhas, `montar que saiu sem gravar: ${queda}, ${por}, volta ${volta}`, erros);
        await fechar({ conferir: false });
      }
    }
  }
  // fechar a página no próprio Montar, logo depois de digitar ou com a gravação já recusada, e abrir de novo; o que outra
  // pessoa gravou nesse meio-tempo, no mesmo campo, vale
  for (const [quando, pausa] of [['logo depois de digitar', 100], ['com a gravação já recusada', 1500]]) {
    const { p, fechar } = await abrirMontar(navegador, s, OUTRO, 1440);
    let caido = true;
    await p.context().route(/\/api\/montar-pauta\?/, (r) => (r.request().method() === 'PUT' && caido ? r.fulfill({ status: 500, json: { erro: 'fora do ar' } }) : r.fallback()));
    const horario = p.locator('.montar-celula [data-campo="horario"]').first();
    const recado = p.locator('[data-campo="recado"]');
    const novo = `8h às ${pausa === 100 ? 16 : 17}h`;
    if (!(await recado.count())) await p.getByRole('button', { name: '+ recado' }).click();
    await recado.fill(`recado de quem caiu ${pausa}`);
    await horario.fill(novo);
    await p.waitForTimeout(pausa);
    // a página fecha com o servidor ainda fora, e a outra pessoa grava depois
    const endereco = p.url();
    await p.goto('about:blank');
    await p.waitForTimeout(300);
    const doOutro = await fetch(`${s.api}/montar-pauta?dia=${OUTRO}`, { headers: { 'cf-access-authenticated-user-email': CHEFE } }).then((r) => r.json());
    await fetch(`${s.api}/montar-pauta?dia=${OUTRO}`, { method: 'PUT', headers: { 'cf-access-authenticated-user-email': CHEFE, 'content-type': 'application/json' }, body: JSON.stringify({ posicoes: doOutro.posicoes, recado: `recado de outra pessoa ${pausa}` }) });
    caido = false;
    await p.goto(endereco);
    await p.locator('.montar-celula').first().waitFor();
    await p.waitForTimeout(1500);
    const erros = [];
    const gravado = await noServidor(s, OUTRO);
    if ((await horario.inputValue()) !== novo || !gravado.includes(novo)) erros.push('o horário digitado sumiu');
    if (!gravado.includes(`recado de outra pessoa ${pausa}`)) erros.push('a cópia velha passou por cima do recado da outra pessoa');
    if (await p.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('promeiro:pauta-por-gravar')))) erros.push('a cópia ficou no navegador depois de gravar');
    dizer(falhas, `montar que saiu sem gravar: fechar ${quando}`, erros);
    await fechar({ conferir: false });
  }
  // a ação da coluna grava por outro caminho: o que caiu depois da saída não volta sozinho, e a caixinha diz
  const { p, fechar } = await abrirMontar(navegador, s, CHEIO, 1440);
  const antes = await noServidor(s, CHEIO);
  let foram = 0;
  await p.context().route(/\/api\/montar-pauta\/[a-z-]+\?/, async (r) => {
    if (r.request().method() !== 'POST') return r.fallback();
    foram++;
    await new Promise((ok) => setTimeout(ok, 700));
    return r.abort();
  });
  const alca = p.locator('.montar-demanda .arrasto-alca').first();
  await alca.scrollIntoViewIfNeeded();
  const de = await alca.boundingBox();
  const para = await p.locator('.montar-celula').nth(1).boundingBox();
  await p.mouse.move(de.x + de.width / 2, de.y + de.height / 2);
  await p.mouse.down();
  await p.mouse.move(para.x + 60, para.y + 60, { steps: 6 });
  await p.mouse.up();
  for (let n = 0; n < 60 && !foram; n++) await p.waitForTimeout(50);
  const erros = foram ? [] : ['a ação não foi ao servidor'];
  await saidas['pelo endereço'](p);
  await p.locator('.desfazer').filter({ hasText: 'a última mudança não foi gravada' }).waitFor({ timeout: 8000 }).catch(() => erros.push('saiu sem dizer que a ação não gravou'));
  if ((await noServidor(s, CHEIO)) !== antes) erros.push('o dia mudou no servidor');
  dizer(falhas, 'montar que saiu sem gravar: a ação da coluna', erros);
  await fechar({ conferir: false });
}

/** A conferência e a publicada com o servidor lento: pedir outro dia volta à grade na hora, esmaecida, e a resposta da
    publicação (e do desfazer) só vale para o dia que a pediu. */
async function conferirAVistaNaTroca(navegador, s, falhas) {
  const { p, fechar, espera } = await abrirMontar(navegador, s, CHEIO, 1440);
  const esmaecida = () => p.locator('.parado-na-troca[inert] .montar-grade').waitFor({ timeout: 700 }).then(() => true, () => false);
  const pedir = (dia) => p.evaluate((d) => (location.hash = `#/pauta/montar/${d}`), dia);
  const aCelula = (dia) => p.locator(`.montar-celula[data-posicao-id^="${dia}"]`).first().waitFor();
  const conferir = async () => {
    await p.getByRole('button', { name: 'Conferir e publicar' }).click();
    await p.locator('.conferir').waitFor();
  };
  let segurar = 0;
  await p.context().route(/\/api\/montar-pauta\/(publicar|desfazer)/, async (r) => {
    await new Promise((ok) => setTimeout(ok, segurar));
    await r.fallback();
  });

  await conferir();
  espera.atraso = 1500;
  await pedir(NA_OUTRA_SEMANA);
  dizer(falhas, 'montar na conferência · outro dia pelo endereço', [...((await esmaecida()) ? [] : ['não voltou à grade no pedido']), ...((await p.locator('.conferir').count()) ? ['a conferência do dia de antes ficou na tela'] : [])]);
  await aCelula(NA_OUTRA_SEMANA);

  // publicar e trocar de dia antes da resposta: o outro dia não vira "no ar", e a publicação vale no dia dela
  espera.atraso = 0;
  await conferir();
  segurar = 1500;
  await p.getByRole('button', { name: /^Publicar/ }).click();
  await p.waitForTimeout(200);
  await pedir(OUTRO);
  await aCelula(OUTRO);
  await p.waitForTimeout(2200);
  const erros = [];
  if (await p.locator('.publicada').count()) erros.push('a tela diz que o outro dia está no ar');
  if ((await p.locator('.estado-do-dia').getAttribute('data-estado')) !== 'rascunho') erros.push('o outro dia deixou de ser rascunho');
  const estadoDe = async (dia) => (await (await fetch(`${s.api}/montar-pauta?dia=${dia}`, { headers: comoChefe })).json()).estado;
  if ((await estadoDe(NA_OUTRA_SEMANA)) !== 'publicado') erros.push('o dia que pediu não foi publicado');
  if ((await estadoDe(OUTRO)) !== 'rascunho') erros.push('o outro dia foi publicado');
  if (await p.getByRole('button', { name: 'Conferir e publicar' }).isDisabled()) erros.push('o botão de publicar ficou preso');
  dizer(falhas, 'montar publicando · trocar de dia antes da resposta', erros);

  // a publicação que falha depois da troca: o aviso diz de que dia ela é
  await pedir(CHEIO);
  await aCelula(CHEIO);
  await p.context().route(/\/api\/montar-pauta\/publicar/, async (r) => {
    await new Promise((ok) => setTimeout(ok, 1200));
    await r.fulfill({ status: 500, json: { erro: 'fora do ar' } });
  });
  await conferir();
  await p.getByRole('button', { name: /^Publicar/ }).click();
  await p.waitForTimeout(200);
  await pedir(OUTRO);
  await aCelula(OUTRO);
  const avisou = await p.getByRole('alert').filter({ hasText: 'Não consegui publicar sexta, 18 de dezembro: fora do ar' }).waitFor({ timeout: 4000 }).then(() => true, () => false);
  dizer(falhas, 'montar publicando · a falha depois da troca diz o dia', avisou ? [] : ['a publicação falhou sem aviso']);

  // da publicada, o "Montar …" responde na hora com o servidor lento, e o Desfazer de antes não mexe no dia novo
  await pedir(NA_OUTRA_SEMANA);
  await aCelula(NA_OUTRA_SEMANA);
  await p.context().unroute(/\/api\/montar-pauta\/publicar/);
  segurar = 0;
  await conferir();
  await p.getByRole('button', { name: /^Publicar/ }).click();
  await p.locator('.publicada').waitFor();
  espera.atraso = 1500;
  await p.getByRole('button', { name: /^Montar / }).last().click();
  dizer(falhas, 'montar publicada · o botão do dia seguinte', [...((await esmaecida()) ? [] : ['não voltou à grade no pedido']), ...((await p.locator('.publicada').count()) ? ['a publicada do dia de antes ficou na tela'] : [])]);
  await p.locator('.dia-vazio').waitFor();
  await fechar({ conferir: false });
}

async function filmar(navegador, s, pasta) {
  for (const [tela, largura] of [['pauta', 1440], ['agenda', 1440], ['pauta', 390], ['agenda', 390]]) {
    if (!doCaso(`${tela} ${largura}`)) continue;
    const t = await abrir(navegador, s, tela, largura);
    const destino = join(pasta, `${tela}-${largura}`);
    mkdirSync(destino, { recursive: true });
    // cada quadro leva no nome o instante em que foi pintado, para o filme sair na velocidade de verdade
    const cdp = await t.p.context().newCDPSession(t.p);
    cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      writeFileSync(join(destino, `${Math.round(metadata.timestamp * 1000)}.jpg`), Buffer.from(data, 'base64'));
      cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
    await t.p.waitForTimeout(500);
    await t.p.evaluate(() => {
      window.__toques = [];
      addEventListener('click', () => window.__toques.push(performance.timeOrigin + performance.now()), true);
    });
    // rolada até a seta encostar no alto da janela; depois, no fim da página
    await t.p.evaluate((raiz) => scrollTo(0, document.querySelector(raiz).querySelector('button[aria-label="Próxima semana"]').getBoundingClientRect().top + scrollY - 12), TELAS[tela].raiz);
    for (const sentido of [1, 1, -1, -1]) (await tocar(t.p, sentido), await t.p.waitForTimeout(1200));
    await TROCAS['três setas para trás, rápido'](t.p);
    await t.p.waitForTimeout(1200);
    for (const sentido of [1, 1, 1]) {
      await t.p.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await t.p.waitForTimeout(400);
      await tocar(t.p, sentido);
      await t.p.waitForTimeout(1200);
    }
    // o relógio da página é o de mentira; o dos quadros, o de verdade
    const atraso = Date.now() - (await t.p.evaluate(() => performance.timeOrigin + performance.now()));
    writeFileSync(join(destino, 'toques.json'), JSON.stringify((await t.p.evaluate(() => window.__toques)).map((x) => x + atraso)));
    await cdp.send('Page.stopScreencast');
    await t.fechar({ conferir: false });
  }
}

async function principal() {
  const s = await subir({ env: { CADASTRO_ADMINS: CHEFE } });
  // com as barras de rolagem de verdade: a barra que aparece e some também empurra a página
  const navegador = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  let falhou = false;
  try {
    await semear(s.api);
    if (process.env.MEDIR) return void (await medirTudo(navegador, s, process.env.MEDIR));
    if (process.env.FILME) return void (await filmar(navegador, s, process.env.FILME));
    await conferirTudo(navegador, s);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador.close();
    await s.descer();
    process.exitCode = falhou ? 1 : 0;
  }
  process.exit();
}
void principal();
