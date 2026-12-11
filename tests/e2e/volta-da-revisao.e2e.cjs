// Ponta a ponta da volta da revisão para as Produções (#507), rodado à parte do vitest:
// `NODE_PATH=$(npm root -g) npm run e2e:volta-da-revisao`.
//
// Muitas Produções fictícias (cinco praças com 150 cada, como o volume grande: mais de 140 numa praça), duas delas com o
// roteiro ligado (uma na Entrada, outra na Entregue, no dia que começa recolhido). A Lia abre o quadro das Produções
// (#520), rola até o card, abre o card, vai ao "abrir a revisão" e volta. Confere:
// 1. o servidor: a primeira leitura das Produções com esse volume, medida (a data de cada claquete era lida
//    normalizando a lista das atrações a cada vez), dentro de um limite com folga;
// 2. a volta mostra na hora as Produções que já estavam na tela, sem passar pelo "Lendo as produções…", mesmo com a
//    releitura segurada (o servidor ocupado): a rolagem como estava e o mesmo card aberto, na hora;
// 3. a releitura chega em segundo plano e traz só o que mudou (a claquete mudada enquanto a Lia estava na revisão), sem
//    o "Lendo" e sem fechar o card;
// 4. o card que estava numa coluna e num subgrupo do dia recolhidos (a Entregue de uns dias atrás): a volta abre os dois
//    e deixa o card rolado e à vista, com o card aberto.
// Cada passo diz o tempo que levou. Nomes, e-mails, textos e ids fictícios.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { subir } = require('./tour.e2e.cjs');
const { abrirCard, cardDe } = require('./chegar.cjs');
const RAIZ = join(__dirname, '..', '..');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) node tests/e2e/volta-da-revisao.e2e.cjs');
  process.exit(2);
}

const LIA = 'lia.moraes@exemplo.com';
const CHEFE = 'chefe.ficticia@exemplo.com';
const VOCAB = { programas: [], redatores: ['Bia Nunes'], editores: ['Eva Manhã'], pauta: [] };
const POR_PRACA = 150;
/** O limite da primeira leitura das Produções no servidor, com as 750: ~250 ms com a máquina parada depois do #507 (era
    ~800 ms). O limite tem folga para a máquina ocupada (o tempo medido sai no relatório); a regra que derrubou o tempo
    tem o teste dela (tests/vocabulario-lembrado.test.ts). */
const LIMITE_DA_LEITURA_MS = 1500;
/** Quanto a releitura da volta fica segurada (o servidor ocupado): a volta não pode esperar por ela. SEGURAR=0 mede a
    volta com o servidor de verdade. */
const SEGURAR_MS = Number(process.env.SEGURAR ?? 15000);
const ID = 'roteiro-da-volta-ficticio';
const DIA = 86_400_000;
const ha = (n) => new Date(Date.now() - n * DIA).toISOString();
const dm = (n) => new Date(Date.now() + n * DIA).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const NOMES = ['Show', 'Festa', 'Novela', 'Jornal', 'Jogo', 'Cozinha', 'Viagem', 'Musical', 'Serie', 'Esporte'];
const PRACAS = [
  ['SP', (c) => `${c} SP`],
  ['G5', (c) => c],
  ['RJ', (c) => `RIO ${c}`],
  ['IN', (c) => `${c} IN`],
  ['VTS', (c) => `VT ${c}`],
];
/** A Produção com o roteiro (a do meio da praça de SP, para a tela ter de rolar até ela) e a que muda na revisão. */
const ALVO = 'Novela SP 72';
const MUDA = 'Jornal SP 73';
/** A Produção entregue há cinco dias (o dia da Entregue que começa recolhido), a que tem o segundo roteiro. */
const ANTIGA = 'Cozinha SP 75';
const ID_ANTIGA = 'roteiro-da-volta-antiga-ficticio';
const MUDADA = 'Jornal Mudado SP 73';

/** A produção da arte, fictícia: `POR_PRACA` em cada praça, de Entrada, Produzindo e Entregue. */
function producoes() {
  const linhas = [];
  let k = 0;
  for (const [sigla, claquete] of PRACAS)
    for (let i = 0; i < POR_PRACA; i++) {
      k++;
      const entregue = i % 5 === 0;
      linhas.push({
        id: `recVolta${k}`,
        fields: { card_ID: `c0ffee${String(k).padStart(18, '0')}`, claquete: claquete(`${NOMES[i % NOMES.length]} ${sigla} ${i} ${dm(i % 7)}`), status: entregue ? '["FINALIZADO"]' : i % 3 ? '["PRODUZINDO"]' : '[]', designers: i % 2 ? '["Lia Moraes"]' : null, arquivado: false, entregue, praca: null, filme: null, artes: 'HOJE | AMANHÃ | DOMINGO', data_entrada: ha(2), ...(entregue ? { data_entrega: ha(i === 75 && sigla === 'SP' ? 5 : 1) } : {}) },
        lastModifiedTime: ha(1),
      });
    }
  return linhas;
}
const ARTE = producoes();
const DESIGNERS = [{ id: 'recDesLia', fields: { designer: 'Lia Moraes', email: LIA, status: 'ativo' } }];
const claqueteDe = (nome) => ARTE.find((l) => l.fields.claquete.startsWith(nome + ' ')).fields.claquete;

async function semear(s) {
  await s.app.releituraPronta;
  const como = (email) => (caminho, init = {}) => fetch(`${s.api}${caminho}`, { ...init, headers: { 'content-type': 'application/json', 'cf-access-authenticated-user-email': email, ...init.headers } });
  for (const email of [CHEFE, LIA]) await como(email)('/eu/tour', { method: 'POST' });
  const meta = { titulo: 'Novela', programa: '', tipoPrograma: 'outro', dataExibicao: hoje, capitulo: null, edicao: '', praca: 'SP', redator: 'Bia Nunes', editor: 'Eva Manhã', locutor: '', selo: '', duracaoAlvoSeg: 30, duracaoModo: 'fechar', layout: 'coluna_unica', status: 'rascunho' };
  const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a cozinha fica cheia e o chef prova o caldo ' }, { type: 'text', text: 'ARTE DA NOITE', marks: [{ type: 'arte', attrs: { id: 'a1', subtipo: '', grupo: null, obs: '', sugerido: false } }] }] }] };
  const ligar = async (id, nome) => {
    const claquete = claqueteDe(nome);
    for (const marco of [undefined, 'exportou']) {
      const r = await como(LIA)(`/roteiros/${id}`, { method: 'PUT', body: JSON.stringify({ roteiro: { id, meta: { ...meta, claquete }, doc, revisao: 1, criadoEm: new Date().toISOString(), atualizadoEm: new Date().toISOString() }, nArtes: 1, marco }) });
      if (!r.ok) throw new Error(`roteiro: ${r.status} ${await r.text()}`);
    }
    s.db.prepare('UPDATE producoes SET roteiro_id = ? WHERE claquete = ?').run(id, claquete);
    return s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(claquete).id;
  };
  const alvo = await ligar(ID, ALVO);
  const antiga = await ligar(ID_ANTIGA, ANTIGA);
  const muda = s.db.prepare('SELECT id FROM producoes WHERE claquete = ?').get(claqueteDe(MUDA)).id;
  assert.equal(s.db.prepare('SELECT count(*) AS n FROM producoes').get().n, PRACAS.length * POR_PRACA, 'as Produções fictícias no banco');
  return { como, alvo, antiga, muda };
}

/** 1. A primeira leitura das Produções com o volume grande. */
async function noServidor(como) {
  const tempos = [];
  for (let i = 0; i < 5; i++) {
    const t0 = performance.now();
    const r = await como(LIA)('/producoes/por-praca');
    assert.ok(r.ok, `a leitura: ${r.status}`);
    const lido = await r.json();
    tempos.push(performance.now() - t0);
    assert.equal(lido.blocos.reduce((n, b) => n + Object.values(b.colunas).reduce((m, c) => m + c.length, 0), 0), PRACAS.length * POR_PRACA, 'todas na tela');
  }
  const mediana = [...tempos].sort((a, b) => a - b)[2];
  console.log(`a leitura das Produções (${PRACAS.length * POR_PRACA}): ${tempos.map((t) => Math.round(t)).join(', ')} ms (mediana ${Math.round(mediana)} ms)`);
  assert.ok(mediana < LIMITE_DA_LEITURA_MS, `a leitura das Produções em menos de ${LIMITE_DA_LEITURA_MS} ms (mediana ${Math.round(mediana)} ms)`);
}

/** Olha a tela quadro a quadro depois do voltar: quando o card da tela e o card aberto aparecem, e se o "Lendo" passou. */
const olharAVolta = (p, alvo, claquete) =>
  p.evaluate(
    ([alvo, claquete]) => {
      const ini = performance.now();
      const visto = { lendo: null, card: null, aberto: null };
      window.__volta = visto;
      const olhar = () => {
        const t = Math.round(performance.now() - ini);
        if (visto.lendo === null && document.querySelector('.prod-lendo')) visto.lendo = t;
        if (visto.card === null && document.querySelector(`.prod-card[data-producao="${CSS.escape(alvo)}"]`)) visto.card = t;
        const d = document.querySelector('[role="dialog"]');
        if (visto.aberto === null && d && d.textContent.includes(claquete)) visto.aberto = t;
        if (performance.now() - ini < 40000) requestAnimationFrame(olhar);
      };
      requestAnimationFrame(olhar);
    },
    [alvo, claquete],
  );

/** A rolagem da tela no card: a da página, a da grade do quadro (para o lado) e onde o card está na janela. */
const rolagensDe = (p, alvo) =>
  p.evaluate((alvo) => {
    const card = document.querySelector(`.prod-card[data-producao="${CSS.escape(alvo)}"]`);
    const r = card?.getBoundingClientRect();
    return { pagina: Math.round(scrollY), grade: Math.round(document.querySelector('.quadro-grade')?.scrollLeft ?? 0), x: Math.round(r?.left ?? -1), y: Math.round(r?.top ?? -1) };
  }, alvo);

/** O card está desenhado (não dentro de coluna ou subgrupo recolhido) e dentro da janela. */
const aVista = (p, alvo) =>
  p.evaluate((alvo) => {
    const card = document.querySelector(`.prod-card[data-producao="${CSS.escape(alvo)}"]`);
    if (!card) return 'sem o card na tela';
    const r = card.getBoundingClientRect();
    if (!r.width || !r.height) return 'o card sem tamanho (recolhido)';
    if (card.closest('[data-recolhida]')) return 'a coluna do card continua recolhida';
    if (card.closest('.quadro-subgrupo')?.querySelector('.prod-dia[data-recolhido]')) return 'o dia do card continua recolhido';
    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) return `o card fora da janela: ${JSON.stringify({ top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) })}`;
    return null;
  }, alvo);

/** 2, 3 e 4. A ida e a volta pela revisão. */
async function aVolta(nav, s, { alvo, antiga, muda }) {
  const ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'cf-access-authenticated-user-email': LIA } });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(LIA), url: s.url }]);
  await ctx.route('**/api/vocabulario', (r) => r.fulfill({ json: VOCAB }));
  // a releitura das Produções, segurada à vontade (o servidor ocupado), e contada
  let segurar = 0;
  let lidas = 0;
  await ctx.route((u) => u.pathname === '/api/producoes/por-praca', async (r) => {
    if (segurar) await new Promise((ok) => setTimeout(ok, segurar));
    await r.continue().catch(() => {});
    lidas++;
  });
  const p = await ctx.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(String(e)));
  let t0 = Date.now();
  await p.goto(`${s.url}#/designer/producoes`);
  const card = p.locator(`.prod-card[data-producao="${alvo}"]`);
  await card.waitFor({ state: 'attached', timeout: 60000 });
  console.log(`as Produções na tela, da primeira vez: ${Date.now() - t0} ms`);
  // a tela rolada até o card (o do meio da praça) e o card aberto
  await cardDe(p, { claquete: claqueteDe(ALVO) }).first().scrollIntoViewIfNeeded();
  await p.evaluate(() => window.scrollBy(0, 120));
  const rolagem = await rolagensDe(p, alvo);
  assert.ok(rolagem.pagina > 300, `a página rolada até o card (${rolagem.pagina} px)`);
  await abrirCard(p, { claquete: claqueteDe(ALVO) });
  const dialogo = p.getByRole('dialog');
  const revisao = dialogo.getByRole('link', { name: 'abrir a revisão' }).first();
  await revisao.waitFor({ timeout: 20000 });
  await revisao.click();
  await p.locator('article.folha .texto').waitFor({ timeout: 30000 });
  // enquanto a Lia está na revisão, outra Produção muda (a releitura da volta traz a mudança)
  s.db.prepare('UPDATE producoes SET claquete = ? WHERE id = ?').run(claqueteDe(MUDA).replace(MUDA, MUDADA), muda);

  // 2. a volta: a releitura segurada, e a tela olhada quadro a quadro
  segurar = SEGURAR_MS;
  const antes = lidas;
  const claquete = claqueteDe(ALVO);
  await olharAVolta(p, alvo, claquete.slice(0, 12));
  t0 = Date.now();
  await p.locator('.topo .aberto-voltar').click();
  await p.waitForFunction(() => location.hash === '#/designer/producoes', null, { timeout: 10000 });
  await p.waitForFunction(() => window.__volta.card !== null && window.__volta.aberto !== null, null, { timeout: SEGURAR_MS }).catch(() => {});
  const visto = await p.evaluate(() => ({ ...window.__volta }));
  console.log(`a volta: o card na tela em ${visto.card ?? '—'} ms, o card aberto em ${visto.aberto ?? '—'} ms, o "Lendo" ${visto.lendo === null ? 'nunca' : `em ${visto.lendo} ms`} (releitura segurada ${SEGURAR_MS} ms)`);
  assert.equal(visto.lendo, null, 'a volta não passa pelo "Lendo as produções…"');
  // na hora: antes de a releitura segurada chegar (a volta não espera o servidor)
  assert.ok(visto.card !== null && visto.card < SEGURAR_MS, `o card na tela antes da releitura (${visto.card} ms)`);
  assert.ok(visto.aberto !== null && visto.aberto < SEGURAR_MS, `o mesmo card aberto antes da releitura (${visto.aberto} ms)`);
  assert.equal(lidas, antes, 'antes de a releitura chegar');
  // a rolagem como estava: a da página e a da grade do quadro; o card no mesmo lugar da tela (uns poucos px de folga:
  // a altura dos cards de cima acaba de assentar)
  const depois = await rolagensDe(p, alvo);
  const perto = (a, b, folga) => Math.abs(a - b) <= folga;
  assert.ok(perto(depois.pagina, rolagem.pagina, 12) && perto(depois.grade, rolagem.grade, 2) && perto(depois.x, rolagem.x, 2) && perto(depois.y, rolagem.y, 12), `a rolagem como estava: antes ${JSON.stringify(rolagem)}, depois ${JSON.stringify(depois)}`);

  // 3. a releitura chega em segundo plano: a mudança aparece, sem o "Lendo" e sem fechar o card
  await p.waitForFunction(() => document.querySelector('.prod-lendo') === null, null, { timeout: 1000 });
  const mudado = p.locator(`.prod-card[data-producao="${muda}"]`);
  await p.waitForFunction(([id, texto]) => document.querySelector(`.prod-card[data-producao="${id}"]`)?.textContent.includes(texto), [muda, MUDADA], { timeout: SEGURAR_MS + 15000 });
  assert.ok(lidas > antes, 'a releitura chegou');
  assert.equal(await p.evaluate(() => window.__volta.lendo), null, 'nem quando a releitura chega');
  assert.match(await dialogo.innerText(), new RegExp(ALVO), 'o card continua aberto');
  assert.ok(await mudado.count(), 'a Produção mudada na tela');
  console.log(`a releitura chegou em ${Date.now() - t0} ms, em segundo plano`);

  // 4. o card numa coluna e num subgrupo recolhidos (a Entregue, o dia de cinco dias atrás): ida e volta pela revisão
  segurar = 0;
  await p.keyboard.press('Escape');
  await dialogo.waitFor({ state: 'detached', timeout: 10000 });
  const claqueteAntiga = claqueteDe(ANTIGA);
  await abrirCard(p, { claquete: claqueteAntiga });
  const cardAntigo = cardDe(p, { claquete: claqueteAntiga }).first();
  await dialogo.getByRole('link', { name: 'abrir a revisão' }).first().click();
  await p.locator('article.folha .texto').waitFor({ timeout: 30000 });
  await p.locator('.topo .aberto-voltar').click();
  await p.waitForFunction(() => location.hash === '#/designer/producoes', null, { timeout: 10000 });
  await p.getByRole('dialog').filter({ hasText: claqueteAntiga.slice(0, 12) }).waitFor({ timeout: 20000 });
  await cardAntigo.waitFor({ state: 'attached' });
  // a coluna e o subgrupo abrem sozinhos, e o card fica rolado e à vista (depois da dobra, que dura uns 300 ms)
  await p.waitForFunction(([id]) => {
    const c = document.querySelector(`.prod-card[data-producao="${CSS.escape(id)}"]`);
    const r = c?.getBoundingClientRect();
    return !!r && r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && !c.closest('[data-recolhida]') && !c.closest('.quadro-subgrupo')?.querySelector('.prod-dia[data-recolhido]');
  }, [antiga], { timeout: 5000 }).catch(() => {});
  assert.equal(await aVista(p, antiga), null, 'a volta ao card do subgrupo recolhido: o card à vista');
  console.log('a volta ao card do subgrupo recolhido: a coluna e o dia abertos, o card à vista e aberto');
  assert.deepEqual(erros, []);
  await ctx.close();
}

async function principal() {
  const { TEABLE_FALSO, teableFalso } = await import(join(RAIZ, 'tests', 'fixtures', 'teable-falso.mjs'));
  const { comTabelas } = await import(join(RAIZ, 'servidor', 'tabelas-do-teable.mjs'));
  const { criarCadastros } = await import(join(RAIZ, 'servidor', 'cadastros.mjs'));
  const teable = teableFalso({ EDICAO_producao: 'pauta_e2e', ARTE_producao: 'arte_e2e', designers: 'designers_e2e' }, { registros: { ARTE_producao: ARTE, designers: DESIGNERS, EDICAO_producao: [] } });
  const PG = { TEABLE_PG_URL: 'postgres://falso', TEABLE_PG_ESQUEMA: 'bseFalso' };
  const env = { CADASTRO_ADMINS: CHEFE, ...TEABLE_FALSO, ...PG };
  const s = await subir({ teable, pg: teable.abrirPg, trello: { env: { ...PG, ...comTabelas({ ARTE_producao: 'arte_e2e' }) }, consultar: teable.consultar }, cadastros: criarCadastros(env, { buscar: teable }), env });
  const ids = await semear(s);
  const nav = await chromium.launch();
  let falhou = false;
  try {
    await noServidor(ids.como);
    await aVolta(nav, s, ids);
    console.log(`ok: a volta da revisão para as Produções (${PRACAS.length * POR_PRACA}, #507): na hora, com a rolagem e o card aberto, sem o "Lendo as produções…"; a releitura em segundo plano traz o que mudou`);
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await nav.close();
    await s.descer();
  }
  process.exit(falhou ? 1 : 0);
}
principal();
