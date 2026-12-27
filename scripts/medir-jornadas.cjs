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
// LATENCIA=ms, PERFIL=pasta (o perfil da CPU de cada jornada).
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

/* `chegar`: a tela em que a jornada começa e o que espera nela; `preparar`: o que se faz antes de contar; `acao`: o que se
   conta; `pronto`: o seletor do conteúdo pedido (sem ele, vale o "assentou"); `teclas`: o tempo é o da pior tecla. */
const JORNADAS = [
  { id: 'primeira', nome: 'Primeira visita (Hoje)', de: 'designer', abre: '#/', pronto: '.hoje-arranjo' },
  { id: 'volta', nome: 'Volta com o cache (Hoje)', de: 'designer', abre: '#/', pronto: '.hoje-arranjo', comCache: true },
  { id: 'producoes', nome: 'Hoje → Produções', de: 'designer', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/designer/producoes'), pronto: CARD },
  { id: 'fila', nome: 'Hoje → Fila', de: 'designer', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/designer'), pronto: '.ficha[data-ancora^="ficha:"]' },
  { id: 'pauta', nome: 'Hoje → Pauta', de: 'editor', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/pauta'), pronto: '.pauta-item' },
  { id: 'semana', nome: 'Pauta: trocar de semana', de: 'editor', chegar: ['#/pauta', '.pauta-item'], acao: tocarEm((p) => p.getByRole('button', { name: 'Semana anterior' }).first()) },
  { id: 'card', nome: 'Produções: abrir um card', de: 'designer', chegar: ['#/designer/producoes', CARD], preparar: escolherOCard, acao: tocarEm('[data-medir-card]'), sinal: 'section.card-aberto', pronto: 'section.card-aberto .pa-arte:not(.pa-lendo-linhas .pa-arte)' },
  { id: 'busca', nome: 'Produções: digitar na busca', de: 'designer', chegar: ['#/designer/producoes', CARD], preparar: async (p) => (await p.keyboard.press('/'), p.locator('.lupa-do-topo input').waitFor()), acao: digitar('festa da'), teclas: true, aparelhos: ['computador'] },
  { id: 'busca-na-fila', nome: 'Fila: digitar na busca', de: 'designer', chegar: ['#/designer', '.ficha[data-ancora^="ficha:"]'], preparar: async (p) => (await p.keyboard.press('/'), p.locator('.lupa-do-topo input').waitFor()), acao: digitar('festa da'), teclas: true, aparelhos: ['computador'] },
  { id: 'arrastar', nome: 'Produções: arrastar um card', de: 'designer', chegar: ['#/designer/producoes', CARD], acao: arrastar, aparelhos: ['computador'] },
  { id: 'revisao', nome: 'Fila: abrir a revisão', de: 'designer', chegar: ['#/designer', '.ficha[data-ancora^="ficha:"]'], acao: ir('#/r/roteiro-massa-0724'), pronto: '.corpo .texto' },
  { id: 'folha', nome: 'Folha: digitar num texto grande', de: 'redator', chegar: [roteiroNovo, '.texto-escrita'], preparar: encherAFolha, acao: digitar('a festa continua hoje'), teclas: true },
  { id: 'filmes', nome: 'Hoje → Filmes (agenda)', de: 'designer', chegar: ['#/', '.hoje-arranjo'], acao: ir('#/filmes'), pronto: '.agenda-filmes .poster-filme-lugar, .agenda-filmes' },
  { id: 'banco-de-filmes', nome: 'Filmes: abrir o banco', de: 'designer', chegar: ['#/filmes', '.agenda-filmes'], acao: tocarEm((p) => p.getByRole('tab', { name: 'banco' })), pronto: '.banco-pasta' },
  { id: 'banco-de-atracoes', nome: 'Fila: abrir o banco de atrações', de: 'designer', chegar: ['#/designer', '.ficha[data-ancora^="ficha:"]'], acao: tocarEm((p) => p.getByRole('tab', { name: 'banco' })), pronto: '.banco-de-atracoes' },
  { id: 'montar', nome: 'Pauta → Montar', de: 'chefe', chegar: ['#/pauta', '.pauta-cabeca'], acao: ir('#/pauta/montar'), pronto: '.montar-turno' },
];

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

/** O que roda na página: as tarefas longas, as teclas e a última mudança. */
function sondas() {
  window.__longas = [];
  window.__teclas = [];
  window.__mudou = 0;
  try { new PerformanceObserver((l) => window.__longas.push(...l.getEntries().map((e) => [e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }); } catch {}
  addEventListener('keydown', (e) => requestAnimationFrame(() => setTimeout(() => window.__teclas.push(performance.now() - e.timeStamp))), { capture: true });
  addEventListener('pointerdown', (e) => (window.__t0 ??= e.timeStamp), { capture: true });
  // o que entra no <head> (os pedaços adiantados no ócio) não muda a tela: fora da conta
  const naTela = (m) => !document.head?.contains(m.target);
  const ligar = () => new MutationObserver((l) => l.some(naTela) && (window.__mudou = performance.now())).observe(document, { childList: true, subtree: true, characterData: true });
  if (document.documentElement) ligar(); else document.addEventListener('readystatechange', ligar, { once: true });
}
const visivel = (sel) => [...document.querySelectorAll(sel)].slice(0, 5).some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
/** O instante em que o conteúdo aparece, já pintado (dois quadros depois). */
const esperarPronto = (p, sel) => p.evaluate(`new Promise((ok, erro) => { setTimeout(() => erro(new Error('o conteúdo não apareceu em 60 s')), 60_000); const visivel = ${visivel}; const ver = () => visivel(${JSON.stringify(sel)}) ? requestAnimationFrame(() => requestAnimationFrame(() => ok(performance.now()))) : requestAnimationFrame(ver); ver(); })`);

async function rodada(navegador, base, j, aparelho, devices, servidor) {
  const email = PESSOAS[j.de];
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
      const parada = await p.evaluate(() => performance.now() - window.__mudou);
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
      await a.p.locator(j.pronto).first().waitFor();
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
    if (process.env.PERFIL) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.start'); }
    if (j.abre) await p.goto(`${base}${j.abre}`, { waitUntil: 'commit' });
    else await j.acao(p);
    const sinal = j.sinal ? await esperarPronto(p, j.sinal) : null;
    const quando = j.pronto ? await esperarPronto(p, j.pronto) : null;
    const assentou = await quieta(a);
    if (process.env.PERFIL) {
      fs.mkdirSync(process.env.PERFIL, { recursive: true });
      fs.writeFileSync(path.join(process.env.PERFIL, `${j.id}-${aparelho}-${Date.now()}.cpuprofile`), JSON.stringify((await cdp.send('Profiler.stop')).profile));
    }
    const depois = await metricas(cdp);
    const cpuDoServidor = (await servidor.cpu()) - cpuAntes;
    const lido = await p.evaluate(() => ({ t0: window.__t0, mudou: window.__mudou, longas: window.__longas, teclas: window.__teclas }));
    const t0 = j.abre ? 0 : lido.t0 ?? inicio;
    const m = (nome) => (depois[nome] ?? 0) - (antes[nome] ?? 0);
    const ateAssentar = Math.max(0, lido.mudou - t0, quando != null ? quando - t0 : 0);
    return {
      tempo: j.teclas ? Math.max(...lido.teclas) : quando != null ? quando - t0 : assentou ? ateAssentar : null,
      sinal: sinal != null ? sinal - t0 : null,
      assentou: assentou ? ateAssentar : null,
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
      if (msg.porta) ok({ porta: msg.porta, cpu: () => new Promise((f) => (filho.once('message', (r) => f(r.cpu)), filho.send('cpu'))), descer: () => new Promise((f) => (filho.once('exit', f), filho.kill('SIGTERM'))) });
    });
  });
}

const COLUNAS = [['tempo', 'Tempo'], ['assentou', 'Assentou'], ['tarefa', 'Maior tarefa'], ['cpu', 'CPU da página'], ['script', 'Script'], ['desenho', 'Estilo e leiaute'], ['servidor', 'CPU do servidor']];
const MEDIDAS = ['tempo', 'sinal', 'assentou', 'tarefa', 'cpu', 'script', 'desenho', 'estilos', 'leiautes', 'elementos', 'servidor', 'pedidos', 'bytes'];
const COMPARADAS = [['tempo', 'Tempo'], ['cpu', 'CPU da página'], ['servidor', 'CPU do servidor'], ['tarefa', 'Maior tarefa'], ['desenho', 'Estilo e leiaute'], ['pedidos', 'Pedidos'], ['bytes', 'Bytes']];
const NOME_DO_APARELHO = { celular: 'Celular (Pixel 7, CPU 4x, 4G)', computador: 'Computador (1440 × 900, 50 Mbps)' };

/** O quantil com interpolação linear (0,5 é a mediana). */
function quantil(v, q) {
  const o = v.filter((x) => x != null).sort((a, b) => a - b);
  if (!o.length) return null;
  const i = (o.length - 1) * q;
  return o[Math.floor(i)] + (o[Math.ceil(i)] - o[Math.floor(i)]) * (i - Math.floor(i));
}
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
function comparacao({ lista, aparelhos, rodadas, pesos }, { tabela, ms, kb }) {
  const formato = (k, n) => (n == null ? '—' : k === 'bytes' ? kb(n) : k === 'pedidos' ? String(Math.round(n * 10) / 10) : ms(n));
  let md = `\n## Peso do início (gzip)\n\n`;
  md += tabela(['Item', 'A', 'B', 'Diferença'], ['js', 'css'].map((tipo) => {
    const [a, b] = pesos.map((p) => p.lista.filter((x) => x.noInicio && x.tipo === tipo).reduce((t, x) => t + x.gzip, 0));
    return [tipo.toUpperCase(), kb(a), kb(b), porcento(a, b)];
  }));
  md += '\n';
  const fora = [];
  for (const aparelho of aparelhos) {
    const linhas = [];
    for (const x of lista.filter((y) => y.aparelho === aparelho)) {
      const semRodada = x.feitas.map((f, v) => (f.length ? null : 'AB'[v])).filter(Boolean);
      if (semRodada.length) {
        fora.push(`${x.j.nome} (${aparelho}): nenhuma rodada válida em ${semRodada.join(' e ')}`);
        continue;
      }
      for (const [k, medida] of COMPARADAS) {
        const [a, b] = x.feitas.map((f) => { const v = f.map((r) => r[k]); return { med: quantil(v, 0.5), iqr: quantil(v, 0.75) - quantil(v, 0.25) }; });
        linhas.push([x.j.nome, medida, formato(k, a.med), formato(k, a.iqr), formato(k, b.med), formato(k, b.iqr), `${x.feitas[0].length} / ${x.feitas[1].length} de ${rodadas}`, porcento(a.med, b.med)]);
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
  const servidores = [];
  const sites = [];
  let navegador;
  try {
    for (const raiz of versoes) {
      const servidor = await subirAMassa(modulo, raiz);
      servidores.push(servidor);
      sites.push(await servirADist(servidor.porta, { comprimirApi: !process.env.SEM_BORDA, dist: path.join(raiz, 'dist') }));
    }
    navegador = await chromium.launch();
    // uma rodada de todas por vez, e as versões alternadas (A, B, A, B…): a carga da máquina pesa igual em todas
    for (let n = 1; n <= rodadas; n++)
      for (const x of lista)
        for (const [v, site] of sites.entries()) {
          const quem = `#${n}${comparando ? ` ${'AB'[v]}` : ''} ${x.aparelho} ${x.j.id}`;
          const medir = () => rodada(navegador, site.url, x.j, x.aparelho, devices, servidores[v]);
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
  } finally {
    await navegador?.close();
    for (const site of sites) await site.fechar();
    for (const servidor of servidores) await servidor.descer();
  }
  for (const x of lista) x.mediana = x.feitas.map((f) => Object.fromEntries(MEDIDAS.map((k) => [k, mediana(f.map((r) => r[k]))])));

  const commits = versoes.map((raiz) => git('rev-parse --short HEAD', raiz));
  const carga = `Carga da máquina (load de 1 min, ${os.cpus().length} núcleos): mediana ${mediana(cargas).toFixed(1)}, de ${Math.min(...cargas).toFixed(1)} a ${Math.max(...cargas).toFixed(1)}. API ${process.env.SEM_BORDA ? 'sem compressão' : 'em gzip'}.`;
  const dados = { lista, aparelhos, rodadas };
  const ferramentas = { tabela, ms, kb };
  const md = comparando
    ? `# A contra B, com uma massa grande de dados\n\nA: \`${commits[0]}\`. B: \`${commits[1]}\`. ${new Date().toISOString()}. ${rodadas} rodadas, alternando A e B. ${carga}\n${comparacao({ ...dados, pesos: versoes.map((raiz) => pesoDaBuild(path.join(raiz, 'dist'))) }, ferramentas)}`
    : `# As jornadas com uma massa grande de dados\n\nCommit \`${commits[0]}\`, ${new Date().toISOString()}. ${rodadas} rodadas; a tabela traz a mediana. ${carga}\n${relatorio(dados, ferramentas)}`;
  const nome = `${comparando ? `comparacao-${commits.join('-')}` : 'jornadas'}-${new Date().toLocaleDateString('en-CA')}.md`;
  const saida = path.resolve(process.env.SAIDA || path.join(__dirname, '..', 'docs', 'medicoes', nome));
  fs.mkdirSync(path.dirname(saida), { recursive: true });
  fs.writeFileSync(saida, md);
  const resultados = lista.map((x) => ({ id: x.j.id, nome: x.j.nome, aparelho: x.aparelho, versoes: x.feitas.map((f, v) => ({ commit: commits[v], rodadas: f, mediana: x.mediana[v] })) }));
  fs.writeFileSync(saida.replace(/\.md$/, '.json'), JSON.stringify({ commits, cargas, resultados }, null, 1));
  console.log(`\nGravado em ${saida}`);
}

module.exports = { medirJornadas };
