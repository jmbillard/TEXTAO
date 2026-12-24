// Ponta a ponta da troca de semana parada, rodado à parte do vitest: `npm run e2e:troca-de-semana`.
//
// Na Pauta e na Agenda da Fila, grava quadro a quadro onde está cada peça da tela durante a troca (as setas, as setas
// seguidas, o teclado, o gesto, o "voltar para hoje") e confere que só o conteúdo dos dias troca: o topo, o seletor dos
// dias, a largura das colunas, a lateral e o que está embaixo não andam mais que 1 px, e o que cresce anda uma vez só.
// As peças são achadas pelo papel (o nome do botão, a classe da peça), nunca pelo lugar delas na página.
//
// O relógio do navegador fica parado em 17/12/2026: a semana de hoje é cheia, a seguinte vazia e a outra cruza o ano.
// A pauta e o "para escalar" vêm pela rota (inventados), para a resposta poder demorar.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:troca-de-semana
// Com MEDIR=arquivo.json, só mede todos os casos e grava as medidas, sem conferir. Com FILME=pasta, grava os quadros da
// mesma troca na Pauta e na Agenda. Com CASO=expressão, só os casos (a tela e a largura) que batem com ela.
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
    resumo: { semEditor: n * 3, semCard: n * 4, alteradoEm: null }, origem: 'banco', copiaEm: null, fora: [], escala: [], turnos: [],
  };
}
const PARA_ESCALAR = { claquetes: ['Festa da Vila', 'Novela Sol', 'Show da Tarde'].map((c, i) => ({ claquete: `${c} 22/12`, chave: `pe-${i}`, pracas: ['G5'], etapa: 'entrada', noTrello: false, entradaEm: null, producoes: [`pe-${i}`] })) };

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

/* ---------- a tela aberta ---------- */

const TELAS = {
  pauta: { raiz: '.pauta-pagina', sanfona: '.pauta-sanfona', titulo: '.titulo-da-pagina' },
  agenda: { raiz: '.secao-trello', sanfona: '.secao-trello .sanfona', titulo: '.titulo-da-agenda' },
};
// a altura deixa a página com barra de rolagem na semana cheia, como numa tela de verdade
const TAMANHOS = { 1440: 900, 1920: 1000, 1024: 800, 768: 900, 390: 844, 360: 780 };

async function abrir(navegador, s, tela, largura, { atraso = 0, criterio, reduzido = false } = {}) {
  const servidor = { atraso };
  const t = await abrirTela(navegador, s, tela, {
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
    },
  });
  await t.p.locator(TELAS[tela].sanfona).waitFor();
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
    'título': '.titulo-da-pagina', 'Montar a pauta': '.pauta-ir-montar', 'interruptor do código': '.pauta-interruptor',
    'resumo (1º)': '.pauta-resumo > :nth-child(1)', 'resumo (2º)': '.pauta-resumo > :nth-child(2)', 'resumo (3º)': '.pauta-resumo > :nth-child(3)',
    'para escalar': '.pauta-para-escalar', 'Minha pauta': '.pauta-minha', 'Minha pauta (nome)': '.pauta-minha h2',
  },
  agenda: {
    'título': '.titulo-da-agenda', 'abas': '.abas-criterio', 'conta': '.secao-trello-conta > :first-child', 'pílula das prioridades': '.secao-trello-conta .cfg-filtro',
    'dias anteriores': '.botao-texto[aria-expanded]', 'sem data': '.semana-avulsa.sem-data',
  },
};
const DAS_DUAS = { 'seta ‹': 'button[aria-label="Semana anterior"]', 'período': '.nav-do-tempo b', 'seta ›': 'button[aria-label="Próxima semana"]', 'voltar para hoje': '.voltar-hoje' };
const DOS_DIAS = { 'seletor do dia': ':is(.sanfona-cab, .sanfona-celula)', 'texto do dia': ':is(.sanfona-rotulo, .sanfona-num)', 'coluna do dia': '.sanfona-dia' };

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
    caixas['página'] = [0, 0, document.documentElement.clientWidth, document.documentElement.scrollHeight];
    const conteudo = [...(s?.querySelectorAll('.pauta-turnos, .pauta-fechado-editores, .agenda-dia-aberto') ?? [])];
    q.push({ t: performance.now(), caixas, dias: [...(s?.querySelectorAll('.sanfona-dia[data-dia], .sanfona-so-o-dia') ?? [])].map((e) => e.dataset.dia).join(' '), aberto: s?.querySelector('.sanfona-dia.aberto, .sanfona-so-o-dia')?.dataset.dia ?? '', lendo: !s, conteudo: conteudo.length, rolagem: scrollY });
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
    outro, e a volta conta outro) e se sumiu da tela. `cresceu`: quanto a altura mudou. */
function movimentos(quadros) {
  const nomes = new Set(quadros.flatMap((q) => Object.keys(q.caixas)));
  const saida = {};
  for (const nome of nomes) {
    let andou = 0;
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
      cresceu = Math.max(cresceu, Math.abs(c[3] - antes[3]));
      if (ultimo) {
        const passo = c.map((v, i) => (Math.abs(v - ultimo[i]) < 0.3 ? 0 : v - ultimo[i]));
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
    saida[nome] = { andou: Math.round(andou * 10) / 10, cresceu: Math.round(cresceu * 10) / 10, vezes, quadrosFora };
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
  'clique num dia': (p, tela) => (tela === 'pauta' || p.viewportSize().width < 700) && p.locator(`${TELAS[tela].sanfona} :is(.sanfona-cab, .sanfona-celula)`).nth(1).click(),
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
/** O que esta troca tirou do lugar, em texto. `soUmaVez`: a peça pode ir a um lugar novo, num movimento só (a primeira vez
    de uma semana mais alta que as já vistas). */
function foraDoLugar(quadros, { soUmaVez = false, menos = () => false, semanas: quantas = 1 } = {}) {
  const erros = [];
  for (const [nome, m] of Object.entries(movimentos(quadros))) {
    // a barra da página acompanha o conteúdo dos dias; o "voltar para hoje" aparece e some no lugar dele
    if (nome === 'página' || menos(nome)) continue;
    if (nome !== 'voltar para hoje' && m.quadrosFora) erros.push(`${nome}: sumiu em ${m.quadrosFora} quadros`);
    if (!soUmaVez && (m.andou > 1 || m.cresceu > 1)) erros.push(`${nome}: andou ${m.andou} px e mudou ${m.cresceu} px de altura`);
    if (m.vezes > 1) erros.push(`${nome}: ${m.vezes} movimentos`);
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
  const erros = foraDoLugar(quadros, o);
  console.log(`${erros.length ? 'FALHOU' : 'ok'} · ${nome}`);
  for (const e of erros.slice(0, 6)) console.log(`    ${e}`);
  if (erros.length) falhas.push(nome);
}

async function conferirTudo(navegador, s) {
  const falhas = [];
  const casos = [['pauta', 1440, {}], ['pauta', 768, {}], ['pauta', 390, {}], ['pauta', 360, {}], ['pauta', 1440, { atraso: 1500 }], ['agenda', 1440, { criterio: 'exibicao' }], ['agenda', 1440, { criterio: 'entrada' }], ['agenda', 768, { criterio: 'exibicao' }], ['agenda', 390, { criterio: 'exibicao' }], ['agenda', 360, { criterio: 'exibicao' }], ['pauta', 1440, { reduzido: true }]];
  for (const [tela, largura, o] of casos) {
    const caso = `${tela} ${largura}${o.criterio ? ` ${o.criterio}` : ''}${o.atraso ? ' servidor lento' : ''}${o.reduzido ? ' movimento reduzido' : ''}`;
    if (!doCaso(caso)) continue;
    const t = await abrir(navegador, s, tela, largura, o);
    const espera = 1100 + 2 * (o.atraso ?? 0);
    // a primeira volta pelas semanas: o que cresce vai ao lugar novo num movimento só
    for (const n of [1, 1, -1, -1, -1, -1, -1, 1]) conferir(falhas, `${caso} · a primeira volta (${n})`, await quadrosDe(t.p, tela, () => seta(t.p, n), { espera }), { soUmaVez: true });
    if (o.atraso) conferir(falhas, `${caso} · três setas até uma semana não lida`, await quadrosDe(t.p, tela, () => TROCAS['três setas para trás, rápido'](t.p), { espera }));
    await t.p.locator('.voltar-hoje').click();
    await t.p.waitForTimeout(espera);
    for (const [nome, agir] of Object.entries(TROCAS)) {
      // o dia escolhido abre a coluna dele: aí quem não anda é o resto da tela
      const menos = nome === 'clique num dia' ? (peca) => / \d$/.test(peca) : undefined;
      // sem movimento, cada toque troca na hora
      const semanas = o.reduzido && nome.startsWith('três') ? 3 : 1;
      conferir(falhas, `${caso} · ${nome}`, await quadrosDe(t.p, tela, () => agir(t.p, tela), { espera }), { menos, semanas });
    }
    await t.fechar({ conferir: false });
  }
  assert.deepEqual(falhas, [], 'trocas que tiraram peças do lugar');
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
    for (const sentido of [1, 1, -1, -1]) (await seta(t.p, sentido), await t.p.waitForTimeout(1200));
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
