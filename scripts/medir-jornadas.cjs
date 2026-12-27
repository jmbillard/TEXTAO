// As jornadas do dia a dia medidas com uma massa grande de dados: `JORNADAS=1 npm run medir:telas`, ou duas versões do app
// lado a lado com `npm run medir:comparar -- <worktree A> <worktree B>`.
//
// O `medir:telas` mede a abertura de cada tela com poucos dados. Aqui vai o que a pessoa faz depois disso: voltar com o
// cache, trocar de tela, abrir um card, digitar, buscar, trocar de semana, arrastar, abrir os bancos. Cada jornada roda
// num contexto novo (cache vazio), no celular (Pixel 7, CPU 4x, 4G) e no computador (1440 × 900, 50 Mbps).
//
// O servidor roda noutro processo: scripts/massa/cheio.cjs (ou outro módulo em MASSA=), que, chamado com o caminho do
// repositório e a porta, sobe o servidor cheio e responde 'cpu' por IPC. Os números de cada jornada:
// - tempo: da ação até o conteúdo pedido estar pintado (nas de digitar, a pior tecla até o quadro seguinte);
// - assentou: a última mudança na página, com 1,5 s sem mexer nem pedir nada (o que se adianta no ócio entra na conta);
// - tarefa: a maior tarefa longa; CPU: o tempo de CPU do fio principal (threadTicks), que oscila menos que o relógio;
// - servidor: a CPU do servidor na jornada; estilo e leiaute: quantas vezes o navegador os refez; pedidos e bytes.
//
// Opções: RODADAS=5, SO=card,busca, APARELHOS=celular,computador, SEM_BUILD=1, SAIDA=arquivo.md (o .json vai ao lado),
// SEM_BORDA=1 (a API sem compressão, como na rede local; por padrão ela vai em gzip, como pela borda da Cloudflare),
// JUNTAR=a.json,b.json (não mede: soma as rodadas de medidas anteriores das mesmas versões num relatório só),
// ENTREGUES=700 (essa quantidade a mais na coluna Entregue; só para a jornada `entregue-no-arrasto-700`),
// LATENCIA=ms, PERFIL=pasta (o perfil da CPU de cada jornada), CAPTURAS=pasta (a tela no "pronto" e no fim, para conferir).
const { fork } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const REDES = {
  celular: { offline: false, latency: 60, downloadThroughput: 9e6 / 8, uploadThroughput: 1.5e6 / 8 },
  computador: { offline: false, latency: 15, downloadThroughput: 50e6 / 8, uploadThroughput: 20e6 / 8 },
};
const QUIETA = 1500;
const CPU = { celular: 4, computador: 1 };
const PESSOAS = { designer: 'lia.moraes@exemplo.com', editor: 'bruno.teixeira@exemplo.com', redator: 'rita.sousa@exemplo.com', chefe: 'chefe.ficticia@exemplo.com' };

const CARD = '.prod-card:not(.saindo .prod-card)';
const ENTRADA = '[data-alvo$="/entrada"]';
const ENTREGUE = '[data-alvo$="/entregue"]';
const ir = (hash) => (p) => p.evaluate((h) => { window.__t0 = performance.now(); location.hash = h; }, hash);
const tocarEm = (seletor) => async (p) => {
  const alvo = typeof seletor === 'string' ? p.locator(seletor).first() : seletor(p);
  await alvo.scrollIntoViewIfNeeded();
  await alvo.click({ timeout: 20_000 });
};
const digitar = (texto) => async (p) => {
  await p.evaluate(() => (window.__teclas = []));
  for (const letra of texto) await p.keyboard.type(letra), await p.waitForTimeout(120);
};

const HOJE_CHEIO = ['.hoje-grupo[data-bloco="meus"] .prod-card', '.hoje-grupo[data-bloco="chegou"] .hoje-lista li'];
const FICHA = '.ficha[data-ancora^="ficha:"]';
const DA_AGENDA = '.agenda-dia-aberto > li';
/** O conteúdo `item` num dia que não estava na tela: a troca de semana acabou quando ele aparece. */
const noutraSemana = (item) => async (p) => {
  const dias = await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-coluna-dia]')].map((e) => e.dataset.colunaDia))]);
  return `[data-coluna-dia]${dias.map((d) => `:not([data-coluna-dia="${d}"])`).join('')} ${item}`;
};
const COM_ENTREGUES = process.env.ENTREGUES ? { id: `-${process.env.ENTREGUES}`, nome: ` (mais ${process.env.ENTREGUES} entregues)` } : { id: '', nome: '' };

/* `chegar`: a tela em que a jornada começa e o que espera nela; `preparar`: o que se faz antes de contar; `acao`: o que se
   conta; `pronto`: os seletores do conteúdo pedido, todos à vista (sem eles, vale o "assentou"); `sinal`: o que aparece
   antes; `prontoNoCelular`: o de lá, quando a tela mostra menos (o card abre com o roteiro
   recolhido); `teclas`: o tempo é o da pior tecla; `desfazer`: devolve o dado que a jornada mudou, fora da conta.
   O `pronto` é o conteúdo, nunca a moldura dele (a caixa vazia, o esqueleto, o "lendo…"): a moldura chega em horas
   diferentes em cada versão. Confira com CAPTURAS=pasta ao mudar um. */
const JORNADAS = [
  { id: 'primeira', nome: 'Primeira visita (Hoje)', de: 'designer', abre: '#/', pronto: HOJE_CHEIO },
  { id: 'volta', nome: 'Volta com o cache (Hoje)', de: 'designer', abre: '#/', pronto: HOJE_CHEIO, comCache: true },
  { id: 'producoes', nome: 'Hoje → Produções', de: 'designer', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/designer/producoes'), pronto: CARD },
  { id: 'fila', nome: 'Hoje → Fila', de: 'designer', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/designer'), pronto: '.ficha[data-ancora^="ficha:"]' },
  { id: 'pauta', nome: 'Hoje → Pauta', de: 'editor', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/pauta'), pronto: '.pauta-item' },
  { id: 'semana', nome: 'Pauta: trocar de semana', de: 'editor', chegar: ['#/pauta', '.pauta-item'], pronto: noutraSemana('.pauta-item'), acao: tocarEm((p) => p.getByRole('button', { name: 'Semana anterior' }).first()) },
  { id: 'card', nome: 'Produções: abrir um card', de: 'designer', chegar: ['#/designer/producoes', CARD], preparar: escolherOCard, acao: tocarEm('[data-medir-card]'), sinal: 'section.card-aberto', pronto: ['section.card-aberto .pa-arte:not(.pa-lendo-linhas .pa-arte)', 'section.card-aberto p.p-loc'], prontoNoCelular: 'section.card-aberto .pa-arte:not(.pa-lendo-linhas .pa-arte)' },
  { id: 'busca', nome: 'Produções: digitar na busca', de: 'designer', chegar: ['#/designer/producoes', CARD], preparar: async (p) => (await p.keyboard.press('/'), p.locator('.lupa-do-topo input').waitFor()), acao: digitar('festa da'), teclas: true, aparelhos: ['computador'] },
  { id: 'busca-na-fila', nome: 'Fila: digitar na busca', de: 'designer', chegar: ['#/designer', '.ficha[data-ancora^="ficha:"]'], preparar: async (p) => (await p.keyboard.press('/'), p.locator('.lupa-do-topo input').waitFor()), acao: digitar('festa da'), teclas: true, aparelhos: ['computador'] },
  { id: 'arrastar', nome: 'Produções: arrastar um card', de: 'designer', chegar: ['#/designer/producoes', CARD], acao: arrastar, desfazer: tocarEm((p) => p.getByRole('button', { name: 'Desfazer' })), aparelhos: ['computador'] },
  { id: `entregue-no-arrasto${COM_ENTREGUES.id}`, nome: `Produções: abrir a Entregue num arrasto${COM_ENTREGUES.nome}`, de: 'designer', chegar: ['#/designer/producoes', CARD], preparar: pegarOCard, acao: levarAteAEntregue, pronto: `${ENTREGUE} .quadro-lugar[data-de] .prod-card`, desfazer: soltarOCard, aparelhos: ['computador'] },
  { id: 'revisao', nome: 'Fila: abrir a revisão', de: 'designer', chegar: ['#/designer', FICHA], acao: ir('#/r/roteiro-massa-0724'), pronto: '.corpo .texto u.arte' },
  { id: 'agenda', nome: 'Hoje → Agenda da Fila', de: 'designer', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/designer'), pronto: DA_AGENDA, aparelhos: ['computador'] },
  { id: 'agenda-semana', nome: 'Agenda da Fila: trocar de semana', de: 'designer', chegar: ['#/designer', DA_AGENDA], pronto: noutraSemana(DA_AGENDA), acao: tocarEm((p) => p.locator('.secao-trello').getByRole('button', { name: 'Semana anterior' })), aparelhos: ['computador'] },
  { id: 'folha', nome: 'Folha: digitar num texto grande', de: 'redator', chegar: [roteiroNovo, '.texto-escrita'], preparar: encherAFolha, acao: digitar('a festa continua hoje'), teclas: true },
  { id: 'filmes', nome: 'Hoje → Filmes (agenda)', de: 'designer', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/filmes'), pronto: '.filmes-dias .poster-filme' },
  { id: 'banco-de-filmes', nome: 'Filmes: abrir o banco', de: 'designer', chegar: ['#/filmes', '.filmes-dias .poster-filme'], acao: tocarEm((p) => p.getByRole('tab', { name: 'banco' })), pronto: '.agenda-filmes .banco-pasta button' },
  { id: 'banco-de-atracoes', nome: 'Fila: abrir o banco de atrações', de: 'designer', chegar: ['#/designer', '.ficha[data-ancora^="ficha:"]'], acao: tocarEm((p) => p.getByRole('tab', { name: 'banco' })), sinal: '.banco-de-atracoes .banco-pasta button', pronto: ['.banco-de-atracoes .banco-pasta button', '.cfg-atr-sem'] },
  { id: 'montar', nome: 'Pauta → Montar', de: 'chefe', chegar: ['#/pauta', '.pauta-cabeca'], acao: ir('#/pauta/montar'), sinal: '.montar-turno .montar-celula', pronto: ['.montar-turno .montar-celula', '.coluna-producoes .coluna-producao'] },
];

/** O que nem `91b8f5ab` nem `c5562a8b` têm: entra no relatório como "não se compara". Quando existir, vira jornada. */
const NAO_EXISTE = ['Agenda da Fila, arrastar um card até outro dia (computador): os cards da Agenda não se arrastam em nenhuma das duas versões'];

/** O primeiro card com artes (a contagem "0 de 3" nele): sem nenhuma, a lista das artes nunca aparece. */
async function escolherOCard(p) {
  const achou = await p.evaluate((sel) => {
    const card = [...document.querySelectorAll(sel)].find((c) => /\d+ de [1-9]/.test(c.textContent));
    if (card) (card.querySelector('.prod-claquete') ?? card).dataset.medirCard = '';
    return !!card;
  }, CARD);
  if (!achou) throw new Error('nenhum card com artes no quadro');
}
/** Um roteiro novo a cada rodada: o texto de uma não soma no da outra. */
async function roteiroNovo(base) {
  const id = `medida-${Date.now()}`;
  const r = await fetch(`${base}api/roteiros-escritos`, { method: 'POST', headers: { 'cf-access-authenticated-user-email': PESSOAS.redator, 'content-type': 'application/json' }, body: JSON.stringify({ id, titulo: 'Medida Fictícia' }) });
  if (!r.ok) throw new Error(`o roteiro novo: ${r.status}`);
  return `#/roteiros/${id}`;
}
async function encherAFolha(p) {
  await p.locator('.texto-escrita [contenteditable="true"], [contenteditable="true"].texto-escrita').first().focus();
  const frase = 'LOC: a cidade acorda cedo e ninguém sabe quem apagou a luz da praça quando o circo chegou. ';
  for (let i = 0; i < 20; i++) await p.keyboard.insertText(frase), await p.keyboard.press('Enter');
  await p.waitForTimeout(1500);
}

/** Da Entrada para Produzindo, com o mouse, em 25 passos. O tempo conta do soltar. */
async function arrastar(p) {
  const card = p.locator(`${ENTRADA} .prod-card .prod-leve-titulo`).first();
  await card.scrollIntoViewIfNeeded();
  const de = await card.boundingBox();
  const ate = await p.locator('[data-alvo$="/produzindo"]').first().boundingBox();
  await p.mouse.move(de.x + 10, de.y + de.height / 2);
  await p.mouse.down();
  await p.mouse.move(de.x + 24, de.y + de.height / 2 + 6, { steps: 3 });
  await p.waitForTimeout(150);
  await p.mouse.move(ate.x + ate.width / 2, ate.y + Math.min(ate.height / 2, 80), { steps: 25 });
  await p.waitForTimeout(200);
  await p.evaluate(() => (window.__t0 = performance.now()));
  await p.mouse.up();
}

/** Tira o primeiro card da Entrada e o deixa no ar, sobre a coluna de Produzindo. */
async function pegarOCard(p) {
  const de = await p.locator(`${ENTRADA} .prod-card .prod-leve-titulo`).first().boundingBox();
  const ate = await p.locator('[data-alvo$="/produzindo"]').first().boundingBox();
  await p.mouse.move(de.x + 10, de.y + de.height / 2);
  await p.mouse.down();
  await p.mouse.move(ate.x + ate.width / 2, ate.y + 80, { steps: 25 });
}
/** Entra na Entregue recolhida e para em cima dela, até ela abrir. A espera do próprio app entra na conta. */
async function levarAteAEntregue(p) {
  const col = await p.locator(ENTREGUE).first().boundingBox();
  await p.evaluate(() => (window.__t0 = performance.now()));
  await p.mouse.move(col.x + col.width / 2, col.y + 20, { steps: 4 });
}
/** O Esc devolve o card ao lugar: nada muda no servidor. */
async function soltarOCard(p) {
  await p.keyboard.press('Escape');
  await p.mouse.up();
}

/** O que roda na página: as tarefas longas, as teclas e a última mudança. */
function sondas() {
  window.__longas = [];
  window.__teclas = [];
  window.__mudou = 0;
  try { new PerformanceObserver((l) => window.__longas.push(...l.getEntries().map((e) => [e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }); } catch {}
  addEventListener('keydown', (e) => (window.__ultimaTecla = e.timeStamp), { capture: true });
  addEventListener('keydown', (e) => requestAnimationFrame(() => setTimeout(() => window.__teclas.push(performance.now() - e.timeStamp))), { capture: true });
  addEventListener('pointerdown', (e) => (window.__t0 ??= e.timeStamp), { capture: true });
  // o que entra no <head> (os pedaços adiantados no ócio) não muda a tela: fora da conta
  const naTela = (m) => !document.head?.contains(m.target);
  const ligar = () => new MutationObserver((l) => l.some(naTela) && (window.__mudou = performance.now())).observe(document, { childList: true, subtree: true, characterData: true });
  if (document.documentElement) ligar(); else document.addEventListener('readystatechange', ligar, { once: true });
}
/** Algum dos primeiros elementos do seletor está à vista: opaco (90%) e com metade da área fora do corte das caixas em volta
    (a vaga que ainda abre corta o que tem dentro). Fora da janela também vale. */
const visivel = (sel) => [...document.querySelectorAll(sel)].slice(0, 8).some((e) => {
  const r = e.getBoundingClientRect();
  if (!r.width || !r.height) return false;
  let [x0, y0, x1, y1, opaco] = [r.left, r.top, r.right, r.bottom, 1];
  for (let x = e; x && x !== document.body; x = x.parentElement) {
    const c = getComputedStyle(x);
    if (c.visibility === 'hidden' || (opaco *= Number(c.opacity)) < 0.9) return false;
    if (x === e || (c.overflowX === 'visible' && c.overflowY === 'visible')) continue;
    const q = x.getBoundingClientRect();
    [x0, y0, x1, y1] = [Math.max(x0, q.left), Math.max(y0, q.top), Math.min(x1, q.right), Math.min(y1, q.bottom)];
  }
  return Math.max(0, x1 - x0) * Math.max(0, y1 - y0) >= (r.width * r.height) / 2;
});
/** O instante em que o conteúdo (um seletor, ou todos os da lista) aparece, já pintado (dois quadros depois). */
const esperarPronto = (p, sel) => p.evaluate(`new Promise((ok, erro) => { setTimeout(() => erro(new Error('o conteúdo não apareceu em 60 s')), 60_000); const visivel = ${visivel}; const ver = () => ${JSON.stringify([sel].flat())}.every(visivel) ? requestAnimationFrame(() => requestAnimationFrame(() => ok(performance.now()))) : requestAnimationFrame(ver); ver(); })`);

/** CAPTURAS=pasta (só para conferir o medidor, nunca numa medida que vale): a captura e o tamanho do que está na tela. */
async function conferir(p, nome) {
  const lido = await p.evaluate(() => ({ texto: document.body.innerText.length, nos: document.body.querySelectorAll('*').length }));
  fs.mkdirSync(process.env.CAPTURAS, { recursive: true });
  await p.screenshot({ path: path.join(process.env.CAPTURAS, `${nome}.png`), timeout: 15_000 }).catch(() => {});
  return lido;
}

/** Há quanto tempo a tela está parada: a última mudança do DOM ou o fim da última animação (a que não acaba não conta). */
function ateParar() {
  for (const a of document.getAnimations()) {
    // o trilho do tempo do Desfazer corre por segundos com a tela já parada
    if (a.effect?.target?.classList.contains('desfazer-trilho')) continue;
    const fim = a.playState === 'running' ? a.effect?.getComputedTiming().endTime : null;
    if (Number.isFinite(fim) && a.currentTime != null) window.__mudou = Math.max(window.__mudou, performance.now() + (fim - a.currentTime) / (a.playbackRate || 1));
  }
  return performance.now() - window.__mudou;
}

async function rodada(navegador, base, j, aparelho, devices, servidor, versao) {
  const email = PESSOAS[j.de];
  for (const sql of await servidor.zerar()) servidor.semFiltro.add(sql);
  const ctx = await navegador.newContext({ ...(aparelho === 'celular' ? devices['Pixel 7'] : { viewport: { width: 1440, height: 900 } }), locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: 'light', serviceWorkers: 'block' });
  await ctx.addCookies([{ name: 'e2e-email', value: encodeURIComponent(email), url: base }]);
  await ctx.addInitScript(sondas);
  const erros = [];
  const abrir = async () => {
    const p = await ctx.newPage();
    p.setDefaultTimeout(45_000);
    p.on('pageerror', (e) => erros.push(String(e)));
    const cdp = await ctx.newCDPSession(p);
    await cdp.send('Network.enable');
    await cdp.send('Performance.enable', { timeDomain: 'threadTicks' });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU[aparelho] });
    await cdp.send('Network.emulateNetworkConditions', REDES[aparelho]);
    const rede = { pedidos: 0, bytes: 0, abertos: new Set(), ultimo: Date.now() };
    cdp.on('Network.requestWillBeSent', (e) => { if (/^(data|blob):/.test(e.request.url) || /\/api\/eventos/.test(e.request.url)) return; rede.pedidos++; rede.abertos.add(e.requestId); rede.ultimo = Date.now(); });
    const acabou = (e) => { rede.bytes += e.encodedDataLength ?? 0; if (rede.abertos.delete(e.requestId)) rede.ultimo = Date.now(); };
    cdp.on('Network.loadingFinished', acabou);
    cdp.on('Network.loadingFailed', acabou);
    return { p, cdp, rede };
  };
  const quieta = async ({ p, rede }) => {
    const limite = Date.now() + 45_000;
    while (Date.now() < limite) {
      const parada = await p.evaluate(ateParar);
      if (parada > QUIETA && !rede.abertos.size && Date.now() - rede.ultimo > QUIETA) return true;
      await p.waitForTimeout(100);
    }
    return false;
  };
  const metricas = async (cdp) => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));

  let a;
  let chegou = false;
  try {
    a = await abrir();
    if (j.comCache) {
      await a.p.goto(`${base}${j.abre}`);
      await esperarPronto(a.p, j.pronto);
      await quieta(a);
      await a.p.close();
      a = await abrir();
    }
    const { p, cdp, rede } = a;
    if (j.chegar) {
      await p.goto(`${base}${typeof j.chegar[0] === 'function' ? await j.chegar[0](base) : j.chegar[0]}`);
      await p.locator(j.chegar[1]).first().waitFor();
      await quieta(a);
      await j.preparar?.(p);
      await quieta(a);
    }
    chegou = true;
    const antes = j.chegar ? await metricas(cdp) : {};
    const redeAntes = { pedidos: rede.pedidos, bytes: rede.bytes };
    const cpuAntes = await servidor.cpu();
    // a quietude conta a partir daqui: a troca que só muda a tela mais tarde (animação) não passa por parada antes de começar
    const inicio = j.chegar ? await p.evaluate(() => ((window.__t0 = undefined), (window.__mudou = performance.now()))) : 0;
    const pronto = typeof j.pronto === 'function' ? await j.pronto(p) : (aparelho === 'celular' && j.prontoNoCelular) || j.pronto;
    if (process.env.PERFIL) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
    if (j.abre) await p.goto(`${base}${j.abre}`, { waitUntil: 'commit' });
    else await j.acao(p);
    const sinal = j.sinal ? await esperarPronto(p, j.sinal) : null;
    const quando = pronto ? await esperarPronto(p, pronto) : null;
    const noPronto = process.env.CAPTURAS && j.pronto ? await conferir(p, `${j.id}-${aparelho}-${versao}-pronto`) : null;
    const assentou = await quieta(a);
    if (process.env.CAPTURAS) {
      const noFim = await conferir(p, `${j.id}-${aparelho}-${versao}-fim`);
      console.log(`  ${j.id} ${aparelho} ${versao}: ${noPronto ? `no pronto ${noPronto.texto} letras e ${noPronto.nos} elementos; ` : ''}no fim ${noFim.texto} letras e ${noFim.nos} elementos`);
    }
    if (process.env.PERFIL) {
      fs.mkdirSync(process.env.PERFIL, { recursive: true });
      fs.writeFileSync(path.join(process.env.PERFIL, `${j.id}-${aparelho}-${Date.now()}.cpuprofile`), JSON.stringify((await cdp.send('Profiler.stop')).profile));
    }
    const depois = await metricas(cdp);
    const cpuDoServidor = (await servidor.cpu()) - cpuAntes;
    const lido = await p.evaluate(() => ({ t0: window.__t0, mudou: window.__mudou, longas: window.__longas, teclas: window.__teclas, ultimaTecla: window.__ultimaTecla }));
    const t0 = j.abre ? 0 : lido.t0 ?? inicio;
    const m = (nome) => (depois[nome] ?? 0) - (antes[nome] ?? 0);
    const ateAssentar = Math.max(0, lido.mudou - t0, quando != null ? quando - t0 : 0);
    if (j.desfazer) {
      await j.desfazer(p);
      await quieta(a);
    }
    return {
      tempo: j.teclas ? Math.max(...lido.teclas) : quando != null ? quando - t0 : assentou ? ateAssentar : null,
      sinal: sinal != null ? sinal - t0 : null,
      assentou: assentou ? ateAssentar : null,
      resultado: j.teclas && assentou ? Math.max(0, lido.mudou - lido.ultimaTecla) : null,
      tarefa: Math.max(0, ...lido.longas.filter(([de]) => de >= inicio - 5).map(([, dura]) => dura)),
      cpu: m('TaskDuration') * 1000, script: m('ScriptDuration') * 1000, desenho: (m('LayoutDuration') + m('RecalcStyleDuration')) * 1000,
      estilos: m('RecalcStyleCount'), leiautes: m('LayoutCount'), elementos: depois.Nodes,
      servidor: cpuDoServidor, pedidos: rede.pedidos - redeAntes.pedidos, bytes: rede.bytes - redeAntes.bytes, erros,
    };
  } catch (e) {
    // DEPURAR=pasta: a captura da tela em que a jornada parou
    const p = ctx.pages().at(-1);
    if (process.env.DEPURAR && p) fs.mkdirSync(process.env.DEPURAR, { recursive: true }), await p.screenshot({ path: path.join(process.env.DEPURAR, `${j.id}-${aparelho}.png`), timeout: 15_000 }).catch(() => {});
    // a CPU gasta separa a página presa num laço (alta) da que ficou esperando a máquina (baixa)
    const cpu = a && (await Promise.race([metricas(a.cdp).then((m) => `${Math.round(m.TaskDuration * 1000)} ms`), new Promise((f) => setTimeout(f, 5000, 'sem resposta'))]).catch(() => 'sem resposta'));
    const erro = new Error(`${String(e.message).split('\n').slice(0, 3).join(' ')} | CPU da página: ${cpu ?? '—'}, pedidos abertos: ${a?.rede.abertos.size ?? 0}${erros.length ? ` | ${erros[0]}` : ''}`);
    erro.naChegada = !chegou;
    throw erro;
  } finally {
    await ctx.close();
  }
}

/** O servidor cheio, num processo à parte, para a CPU dele não se misturar com a do Playwright. */
function subirAMassa(modulo, raiz) {
  const filho = fork(modulo, [raiz, '0'], { stdio: ['ignore', 'ignore', 'inherit', 'ipc'], execArgv: ['--no-warnings'] });
  return new Promise((ok, erro) => {
    filho.once('exit', (c) => erro(new Error(`a massa saiu antes de ficar pronta (${c})`)));
    filho.on('message', (msg) => {
      if (msg.porta) ok({ porta: msg.porta, cpu: () => new Promise((f) => (filho.once('message', (r) => f(r.cpu)), filho.send('cpu'))), zerar: () => new Promise((f) => (filho.once('message', (r) => f(r.semFiltro)), filho.send('zerar'))), descer: () => new Promise((f) => (filho.once('exit', f), filho.kill('SIGTERM'))) });
    });
  });
}

const COLUNAS = [['tempo', 'Tempo'], ['assentou', 'Assentou'], ['tarefa', 'Maior tarefa'], ['cpu', 'CPU da página'], ['script', 'Script'], ['desenho', 'Estilo e leiaute'], ['servidor', 'CPU do servidor']];
const MEDIDAS = ['tempo', 'sinal', 'assentou', 'resultado', 'tarefa', 'cpu', 'script', 'desenho', 'estilos', 'leiautes', 'elementos', 'servidor', 'pedidos', 'bytes'];
const COMPARADAS = [['tempo', 'Tempo'], ['sinal', 'Primeiro sinal'], ['resultado', 'Da última tecla até parar'], ['assentou', 'Assentou'], ['cpu', 'CPU da página'], ['servidor', 'CPU do servidor'], ['tarefa', 'Maior tarefa'], ['desenho', 'Estilo e leiaute'], ['pedidos', 'Pedidos'], ['bytes', 'Bytes']];
const NOME_DO_APARELHO = { celular: 'Celular (Pixel 7, CPU 4x, 4G)', computador: 'Computador (1440 × 900, 50 Mbps)' };

/** O quantil com interpolação linear (0,5 é a mediana). */
function quantil(v, q) {
  const o = v.filter((x) => x != null).sort((a, b) => a - b);
  if (!o.length) return null;
  const i = (o.length - 1) * q;
  return o[Math.floor(i)] + (o[Math.ceil(i)] - o[Math.floor(i)]) * (i - Math.floor(i));
}
/** A mediana, o espaço entre os quartis e quantas medidas valem. */
const resumir = (v) => ({ med: quantil(v, 0.5), iqr: quantil(v, 0.75) - quantil(v, 0.25), n: v.filter((x) => x != null).length });
const porcento = (a, b) => (a ? `${b >= a ? '+' : ''}${(((b - a) / a) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '—');

/** A tabela de uma jornada só na versão medida. */
function relatorio({ lista, aparelhos, rodadas }, { tabela, ms, kb }) {
  const faixa = (v) => (v.length ? `${Math.round(Math.min(...v))} a ${Math.round(Math.max(...v))}` : '—');
  let md = '';
  for (const aparelho of aparelhos) {
    const r = lista.filter((x) => x.aparelho === aparelho).map((x) => ({ nome: x.j.nome, rodadas: x.feitas[0], mediana: x.mediana[0] }));
    if (!r.length) continue;
    md += `\n## ${NOME_DO_APARELHO[aparelho]}\n\n`;
    md += tabela(['Tela', ...COLUNAS.map(([, n]) => n), 'Tempo, de/até', 'Estilos / leiautes', 'Nós', 'Pedidos', 'Bytes'], r.map((x) => [x.nome, ...COLUNAS.map(([k]) => ms(x.mediana[k])), faixa(x.rodadas.map((y) => y.tempo)), `${x.mediana.estilos ?? '—'} / ${x.mediana.leiautes ?? '—'}`, String(x.mediana.elementos ?? '—'), String(x.mediana.pedidos ?? '—'), kb(x.mediana.bytes ?? 0)]));
    md += '\n';
    for (const x of r) if (x.mediana.sinal != null) md += `\n${x.nome}: o painel aparece em ${ms(x.mediana.sinal)}.\n`;
    const falhas = r.filter((x) => x.rodadas.length < rodadas || x.rodadas.some((y) => y.erros.length || y.assentou == null));
    if (falhas.length) md += `\nCom problema: ${falhas.map((x) => `${x.nome} (${x.rodadas.length} de ${rodadas} rodadas${x.rodadas.some((y) => y.assentou == null) ? ', não assentou em 45 s' : ''}${x.rodadas.flatMap((y) => y.erros)[0] ? `, ${x.rodadas.flatMap((y) => y.erros)[0]}` : ''})`).join('; ')}.\n`;
  }
  return md;
}

/** A e B lado a lado: a mediana, o espaço entre os quartis (Q3 − Q1), as rodadas válidas e a diferença de B para A. */
function comparacao({ lista, aparelhos, pesos }, { tabela, ms, kb }) {
  const formato = (k, n) => (n == null ? '—' : k === 'bytes' ? kb(n) : k === 'pedidos' ? String(Math.round(n * 10) / 10) : ms(n));
  let md = `\n## Peso do início (gzip)\n\n`;
  md += tabela(['Item', 'A', 'B', 'Diferença'], ['js', 'css'].map((tipo) => {
    const [a, b] = pesos.map((p) => p.lista.filter((x) => x.noInicio && x.tipo === tipo).reduce((t, x) => t + x.gzip, 0));
    return [tipo.toUpperCase(), kb(a), kb(b), porcento(a, b)];
  }));
  md += '\n';
  for (const aparelho of aparelhos) {
    const linhas = lista.filter((x) => x.aparelho === aparelho && x.feitas.every((f) => f.length)).map((x) => {
      const [a, b] = x.feitas.map((f) => resumir(f.map((r) => r.tempo)));
      return [x.j.nome, ms(a.med), ms(b.med), porcento(a.med, b.med), `${a.n} / ${b.n}`, `${ms(a.iqr)} / ${ms(b.iqr)}`, Math.abs(b.med - a.med) <= Math.max(a.iqr, b.iqr) ? 'empate' : b.med < a.med ? 'B mais rápida' : 'B mais lenta'];
    });
    if (linhas.length) md += `\n## Resumo, ${NOME_DO_APARELHO[aparelho]}\n\nO tempo de cada jornada, a mediana. É empate quando a diferença não passa do maior espaço entre os quartis.\n\n${tabela(['Tela', 'A', 'B', 'B contra A', 'Válidas (A / B)', 'Quartis (A / B)', 'Resultado'], linhas)}\n`;
  }
  const fora = [...NAO_EXISTE];
  for (const aparelho of aparelhos) {
    const linhas = [];
    for (const x of lista.filter((y) => y.aparelho === aparelho)) {
      const semRodada = x.feitas.map((f, v) => (f.length ? null : 'AB'[v])).filter(Boolean);
      if (semRodada.length) {
        fora.push(`${x.j.nome} (${aparelho}): nenhuma rodada válida em ${semRodada.join(' e ')}`);
        continue;
      }
      for (const [k, medida] of COMPARADAS) {
        const [a, b] = x.feitas.map((f) => resumir(f.map((r) => r[k])));
        if (a.med == null && b.med == null) continue;
        linhas.push([x.j.nome, medida, formato(k, a.med), formato(k, a.iqr), formato(k, b.med), formato(k, b.iqr), `${a.n} / ${b.n}`, porcento(a.med, b.med)]);
      }
    }
    if (linhas.length) md += `\n## ${NOME_DO_APARELHO[aparelho]}\n\n${tabela(['Tela', 'Medida', 'A, mediana', 'A, quartis', 'B, mediana', 'B, quartis', 'Válidas (A / B)', 'B contra A'], linhas)}\n`;
  }
  if (fora.length) md += `\n## Não se compara\n\n${fora.map((f) => `- ${f}.`).join('\n')}\n`;
  const erros = lista.flatMap((x) => x.feitas.map((f, v) => { const e = f.flatMap((r) => r.erros)[0]; return e && `- ${x.j.nome} (${x.aparelho}, ${'AB'[v]}): ${e}`; })).filter(Boolean);
  if (erros.length) md += `\n## Erros de página\n\n${erros.join('\n')}\n`;
  return md;
}

async function medirJornadas({ versoes, chromium, devices, servirADist, pesoDaBuild, mediana, tabela, ms, kb, git }) {
  const modulo = path.resolve(process.env.MASSA || path.join(__dirname, 'massa', 'cheio.cjs'));
  if (!fs.existsSync(modulo)) throw new Error(`a massa não está em ${modulo}`);
  const rodadas = Number(process.env.RODADAS || 5);
  const so = process.env.SO?.split(',');
  const aparelhos = (process.env.APARELHOS || 'celular,computador').split(',');
  const comparando = versoes.length > 1;
  const cargas = [os.loadavg()[0]];
  const lista = aparelhos.flatMap((aparelho) => JORNADAS.filter((j) => (!so || so.includes(j.id)) && (!j.aparelhos || j.aparelhos.includes(aparelho))).map((j) => ({ j, aparelho, feitas: versoes.map(() => []) })));
  const commits = versoes.map((raiz) => git('rev-parse --short HEAD', raiz));
  const nome = `${comparando ? `comparacao-${commits.join('-')}` : 'jornadas'}-${new Date().toLocaleDateString('en-CA')}.md`;
  const saida = path.resolve(process.env.SAIDA || path.join(__dirname, '..', 'docs', 'medicoes', nome));
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  const gravarAsRodadas = () => {
    const resultados = lista.map((x) => ({ id: x.j.id, nome: x.j.nome, aparelho: x.aparelho, versoes: x.feitas.map((f, v) => ({ commit: commits[v], rodadas: f, mediana: Object.fromEntries(MEDIDAS.map((k) => [k, mediana(f.map((r) => r[k]))])) })) }));
    fs.writeFileSync(saida.replace(/\.md$/, '.json'), JSON.stringify({ commits, cargas, resultados }, null, 1));
  };
  if (process.env.JUNTAR) {
    lista.length = 0;
    for (const arq of process.env.JUNTAR.split(',')) {
      const dados = JSON.parse(fs.readFileSync(arq, 'utf8'));
      if (String(dados.commits) !== String(commits)) throw new Error(`${arq} mediu ${dados.commits}, e não ${commits}`);
      cargas.push(...dados.cargas);
      for (const r of dados.resultados) {
        let x = lista.find((y) => y.j.id === r.id && y.aparelho === r.aparelho);
        if (!x) lista.push((x = { j: { id: r.id, nome: r.nome }, aparelho: r.aparelho, feitas: versoes.map(() => []) }));
        r.versoes.forEach((v, i) => x.feitas[i].push(...v.rodadas));
      }
    }
  }
  const servidores = [];
  const semFiltro = versoes.map(() => new Set());
  const sites = [];
  let navegador;
  if (!process.env.JUNTAR) try {
    for (const raiz of versoes) {
      const servidor = await subirAMassa(modulo, raiz);
      servidores.push(Object.assign(servidor, { semFiltro: semFiltro[servidores.length] }));
      sites.push(await servirADist(servidor.porta, { comprimirApi: !process.env.SEM_BORDA, dist: path.join(raiz, 'dist') }));
    }
    navegador = await chromium.launch();
    // uma rodada de todas por vez, e as versões alternadas, com a ordem trocada a cada rodada (A B, B A…): a carga da máquina pesa igual nas duas
    for (let n = 1; n <= rodadas; n++) {
      for (const x of lista)
        for (const v of n % 2 ? sites.keys() : [...sites.keys()].reverse()) {
          const site = sites[v];
          const quem = `#${n}${comparando ? ` ${'AB'[v]}` : ''} ${x.aparelho} ${x.j.id}`;
          const medir = () => rodada(navegador, site.url, x.j, x.aparelho, devices, servidores[v], 'AB'[v]);
          try {
            // às vezes a rede simulada do Chromium trava na chegada, antes do que se mede: essa rodada se repete uma vez
            const r = await medir().catch((e) => {
              if (!e.naChegada) throw e;
              console.log(`${quem}: travou na chegada, repetindo`);
              return medir();
            });
            x.feitas[v].push(r);
            console.log(`${quem}: ${ms(r.tempo)}, tarefa ${ms(r.tarefa)}, CPU ${ms(r.cpu)}, servidor ${ms(r.servidor)}, ${r.pedidos} pedidos, ${kb(r.bytes)}${r.erros.length ? `, ERRO ${r.erros[0]}` : ''}`);
          } catch (e) {
            console.log(`${quem}: não deu (${String(e.message).split('\n')[0]})`);
          }
          cargas.push(os.loadavg()[0]);
        }
      // a medida que cai no meio não perde as rodadas já feitas (o JUNTAR as soma)
      gravarAsRodadas();
    }
  } finally {
    await navegador?.close();
    for (const site of sites) await site.fechar();
    for (const servidor of servidores) await servidor.descer();
  }
  semFiltro.forEach((s, v) => s.forEach((sql) => console.log(`consulta sem filtro reconhecido em ${'AB'[v]} (leu a tabela toda): ${sql}`)));
  for (const x of lista) x.mediana = x.feitas.map((f) => Object.fromEntries(MEDIDAS.map((k) => [k, mediana(f.map((r) => r[k]))])));

  const carga = `Carga da máquina (load de 1 min, ${os.cpus().length} núcleos): mediana ${mediana(cargas).toFixed(1)}, de ${Math.min(...cargas).toFixed(1)} a ${Math.max(...cargas).toFixed(1)}. API ${process.env.SEM_BORDA ? 'sem compressão' : 'em gzip'}.`;
  const dados = { lista, aparelhos, rodadas };
  const ferramentas = { tabela, ms, kb };
  const md = comparando
    ? `# A contra B, com uma massa grande de dados\n\nA: \`${commits[0]}\`. B: \`${commits[1]}\`. ${new Date().toISOString()}. ${process.env.JUNTAR ? 'Medidas juntas' : `${rodadas} rodadas`}, alternando A e B. ${carga}\n${comparacao({ ...dados, pesos: versoes.map((raiz) => pesoDaBuild(path.join(raiz, 'dist'))) }, ferramentas)}`
    : `# As jornadas com uma massa grande de dados\n\nCommit \`${commits[0]}\`, ${new Date().toISOString()}. ${rodadas} rodadas; a tabela traz a mediana. ${carga}\n${relatorio(dados, ferramentas)}`;
  fs.writeFileSync(saida, md);
  gravarAsRodadas();
  console.log(`\nGravado em ${saida}`);
}

module.exports = { medirJornadas };
