// Ponta a ponta da troca de dia e de semana no Montar a pauta, rodado à parte do vitest: `npm run e2e:montar-pauta-troca`.
//
// Grava quadro a quadro a troca (um dia cheio, um vazio, um com pouco, a semana seguinte e a de antes; a página no alto,
// no meio e no fim; o servidor rápido e o lento): o dia de antes fica até o novo chegar, a página não encolhe e as setas
// não andam. No meio da troca, com o servidor lento, nada do dia de antes se edita, se arrasta nem se grava no dia
// errado; o que foi digitado antes do toque vai para o dia dele; e o que não gravou segura a troca, com o aviso.
//
// O relógio do navegador fica parado em 17/12/2026. Os dias são inventados.
//
// Precisa do Playwright com o Chromium. Instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:montar-pauta-troca
// Com CASO=expressão, só os casos que batem com ela ("1440 servidor lento", "no meio da troca", "não gravou").
const assert = require('node:assert/strict');
const { subir } = require('./tour.e2e.cjs');
const { abrirTela } = require('./chegar.cjs');
const { centroDe } = require('./coerencia.cjs');

let chromium;
try {
  ({ chromium } = require('playwright'));
} catch {
  console.error('Playwright não encontrado. Com ele instalado globalmente: NODE_PATH=$(npm root -g) npm run e2e:montar-pauta-troca');
  process.exit(2);
}

const CHEFE = 'chefe.ficticia@exemplo.com';
const HOJE = '2026-12-17';
const TAMANHOS = { 1440: 900, 768: 900, 390: 844 };
const mais = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const diaMes = (iso) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
const EDITORES = ['Ana Ribeiro', 'Bruno Teixeira', 'Carla Duarte'];
const EM_PRODUCAO = ['Festa da Vila', 'Novela Sol', 'Show da Tarde'].map((c, i) => ({ claquete: `${c} 22/12`, chave: `pe-${i}`, pracas: ['G5'], etapa: 'entrada', noTrello: false, entradaEm: null, producoes: [`pe-${i}`], comApelido: '', versoesLidas: [] }));

const doCaso = (caso) => new RegExp(process.env.CASO || '').test(caso);
function dizer(falhas, nome, erros) {
  console.log(`${erros.length ? 'FALHOU' : 'ok'} · ${nome}`);
  for (const e of erros.slice(0, 6)) console.log(`    ${e}`);
  if (erros.length) falhas.push(nome);
}
const tocar = (p, sentido) => p.evaluate((nome) => document.querySelector(`button[aria-label="${nome}"]`).click(), sentido > 0 ? 'Próxima semana' : 'Semana anterior');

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
  const posicao = (dia, k) => ({ id: `${dia}-p${k}`, turno: ['madrugada', 'tarde'][k % 2], editor: EDITORES[k % 3], ilha: '', horario: '14h às 23h', demandas: Array.from({ length: 4 }, (_, d) => ({ id: `${dia}-d${k}-${d}`, texto: `Atração ${'ABCDEFGH'[k]}${d + 1} ${diaMes(dia)}` })), avisos: [] });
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
        if (u.pathname.endsWith('/claquetes')) return r.fulfill({ json: { dia: doDia, claquetes: EM_PRODUCAO, producoesDoDia: [], deFora: [] } }).catch(() => undefined);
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

/** Quadro a quadro: a página nunca fica sem o dia nem encolhe, e as setas não andam, com a página no alto, no meio e no fim. */
async function conferirAsPecas(navegador, s, falhas, largura, o) {
  const caso = `${largura}${o.atraso ? ' servidor lento' : ''}${o.reduzido ? ' movimento reduzido' : ''}`;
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
    dizer(falhas, `no meio da troca · ${nome}`, [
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
  dizer(falhas, 'no meio da troca · o digitado antes do toque, e três setas', [
    ...(doCheio.includes('recado de antes do toque') ? [] : ['o recado não foi gravado no dia dele']),
    ...outros.flatMap((d, i) => (d === antes[i + 1] ? [] : [`o dia ${dias[i + 1]} mudou no servidor`])),
    ...(escritas.every((e) => e.dia === CHEIO) ? [] : ['gravou em outro dia']),
  ]);
  assert.deepEqual(t.erros, []);
  await t.fechar({ conferir: false });
}

/** O servidor recusa gravar: a tela não sai do dia com o que foi digitado só nela, e volta a trocar quando ele grava. */
async function conferirONaoGravado(navegador, s, falhas) {
  const { p, fechar } = await abrirMontar(navegador, s, OUTRO, 1440);
  const fora = await noServidor(s, VAZIO);
  await p.context().route(/\/api\/montar-pauta\?/, (r) => (r.request().method() === 'PUT' ? r.fulfill({ status: 500, json: { erro: 'fora do ar' } }) : r.fallback()));
  const horario = p.locator('.montar-celula [data-campo="horario"]').first();
  await horario.fill('7h às 16h');
  await abaDoDia(p, VAZIO).click();
  await p.getByRole('alert').filter({ hasText: 'Não consegui gravar domingo, 20 de dezembro' }).waitFor();
  const erros = [];
  if ((await noServidor(s, VAZIO)) !== fora) erros.push('o dia vazio mudou');
  await abaDoDia(p, OUTRO).click();
  await p.locator('.montar-celula').first().waitFor();
  const naTela = await horario.inputValue();
  if (naTela !== '7h às 16h') erros.push(`de volta ao dia, o horário está "${naTela}"`);
  await p.context().unroute(/\/api\/montar-pauta\?/);
  await p.context().route(/\/api\/montar-pauta\?/, (r) => r.continue());
  await abaDoDia(p, VAZIO).click();
  await p.locator('.dia-vazio').waitFor();
  if (!(await noServidor(s, OUTRO)).includes('7h às 16h')) erros.push('com o servidor de volta, o horário não foi gravado no dia dele');
  if ((await noServidor(s, VAZIO)) !== fora) erros.push('o horário foi parar no dia vazio');
  dizer(falhas, 'o que não gravou segura a troca', erros);
  await fechar({ conferir: false });
}

async function principal() {
  const s = await subir({ env: { CADASTRO_ADMINS: CHEFE } });
  // com as barras de rolagem de verdade: a barra que aparece e some também empurra a página
  const navegador = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  let falhou = false;
  try {
    await semearMontar(s);
    const falhas = [];
    const pecas = [[1440, { atraso: 900 }], [390, { atraso: 900 }], [1440, {}], [768, {}], [390, {}], [1440, { reduzido: true }]]
      .filter(([largura, o]) => doCaso(`${largura}${o.atraso ? ' servidor lento' : ''}${o.reduzido ? ' movimento reduzido' : ''}`))
      .map(([largura, o]) => () => conferirAsPecas(navegador, s, falhas, largura, o));
    // estes só leem: três janelas ao mesmo tempo
    await Promise.all([0, 1, 2].map(async () => { for (let f; (f = pecas.shift()); ) await f(); }));
    if (doCaso('no meio da troca')) await conferirNoMeioDaTroca(navegador, s, falhas);
    if (doCaso('não gravou')) await conferirONaoGravado(navegador, s, falhas);
    assert.deepEqual(falhas, [], 'trocas que falharam');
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
