// As conferências de coerência entre as telas (#171), para os e2e de cada tela usarem as mesmas:
// - nada de check verde: o estado vai na bolinha (BolinhaDeEstado), nunca num ✓ em --ok;
// - a lupa no lugar de todas (#209): na barra do topo do app (.barra-topo), à esquerda do perfil, na mesma posição (x e
//   y) em todas as telas, no computador e no celular. A tela sem busca guarda o lugar dela (.lupa-do-topo vazia);
// - nada se sobrepõe (#199, #238): os blocos de uma região não se cruzam, os itens ficam dentro do bloco e o texto não
//   sai cortado;
// - os riscos à mão (#240): nenhum texto riscado com o line-through reto;
// - a rolagem fora dos cantos (#254): nenhuma área que rola mostra a barra encostada num canto arredondado (o dela ou
//   o de um bloco de fora), no espírito do check-scroll-corners do Padeiro;
// - as vagas (#261): o item que entra numa lista abre o espaço e o que sai fecha, a altura passando por valores
//   intermediários, sem o vizinho pular; com o movimento reduzido, nada anima.
// - o PROMeiro sóbrio (#262): nenhum texto na letra à mão (a Caveat, ou qualquer cursiva) e nenhum texto inclinado.
// - o texto inteiro nos botões (#348): nenhuma letra com a descida (g, j, p, q, y) ou o topo cortados pela caixa visível.
// - o lugar único (#558): a unha, o check verde e o "nada vaza para o lado" na tela (`semUnha`, `semCheckVerde`,
//   `semRolagemDeLado`) moram aqui, uma cópia só, e as baterias as chamam; rodam em todo modo.
const assert = require('node:assert/strict');

/** Os ✓ à vista pintados em --ok (o ícone "certo" ou o caractere), com a classe de onde estão. Vazio é o certo. */
async function checksVerdes(p) {
  return p.evaluate(() => {
    const amostra = document.createElement('i');
    amostra.style.color = 'var(--ok)';
    document.body.appendChild(amostra);
    const ok = getComputedStyle(amostra).color;
    amostra.remove();
    const aVista = (e) => {
      const r = e.getBoundingClientRect();
      const c = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && c.display !== 'none' && Number(c.opacity) > 0;
    };
    const icones = [...document.querySelectorAll('svg path[d="M20 6L9 17l-5-5"]')].map((d) => d.closest('svg'));
    const texto = [];
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) if (/[✓✔]/.test(n.nodeValue) && n.parentElement) texto.push(n.parentElement);
    return [...icones, ...texto].filter((e) => aVista(e) && getComputedStyle(e).color === ok).map((e) => `${e.parentElement?.className || e.tagName}`);
  });
}

/** Nenhum check verde na tela (#558): o `checksVerdes` com o aviso, para a bateria chamar numa linha. */
async function semCheckVerde(p, onde) {
  assert.deepEqual(await checksVerdes(p), [], `${onde}: nada de check verde`);
}

/**
 * Nenhuma unha (#558): nenhum elemento de `seletor` (o corpo todo, por padrão) leva faixa colorida na borda esquerda (`border-left` de 3 px ou mais com cor
 * diferente da do topo) nem `box-shadow: inset Npx 0`. A unha de um estilo montado no JavaScript, que o vitest não lê,
 * só esta conferência pega.
 */
async function semUnha(p, onde, seletor = 'body *') {
  const unhas = await p.evaluate(
    (seletor) =>
      [...document.querySelectorAll(seletor)]
        .filter((e) => {
          if (e.closest('.collaboration-cursor__caret')) return false;
          const c = getComputedStyle(e);
          const borda = parseFloat(c.borderLeftWidth) >= 3 && c.borderLeftStyle !== 'none' && c.borderLeftColor !== c.borderTopColor;
          const sombra = /inset\s+([3-9]|\d{2,})px\s+0/.test(c.boxShadow);
          return borda || sombra;
        })
        .map((e) => e.className),
    seletor,
  );
  assert.deepEqual(unhas, [], `${onde}: nada de unha`);
}

/** Nada vaza para o lado (#558): a página não rola na horizontal. */
async function semRolagemDeLado(p, onde) {
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${onde}: a página não rola para o lado`);
}

/**
 * Onde a lupa está (#209): o lugar dela na barra do topo (`.lupa-do-topo`, logo antes do perfil) e a lupa dentro dele.
 * `x` e `y` são a ponta direita e o topo do lugar, para `mesmoLugar` comparar entre as telas. `ok` diz que o lugar está
 * na barra, colado no perfil, e que a lupa está nele (com `semBusca`, que o lugar está vazio e guardado).
 */
async function lugarDaLupa(p, { semBusca = false } = {}) {
  return p.evaluate((semBusca) => {
    const lugar = [...document.querySelectorAll('.lupa-do-topo')].find((e) => e.getBoundingClientRect().width > 0);
    if (!lugar) return { ok: false, motivo: 'sem o lugar da lupa na barra do topo' };
    const r = lugar.getBoundingClientRect();
    const naBarra = !!lugar.closest('.barra-topo');
    const proximo = lugar.nextElementSibling;
    const antesDoPerfil = !!proximo?.matches('.perfil');
    const lupa = lugar.querySelector('.busca.lupa');
    const temLupa = !!lupa && lupa.getBoundingClientRect().width > 0;
    const motivo = !naBarra ? 'o lugar fora da barra do topo' : !antesDoPerfil ? `depois do lugar: ${proximo?.className || proximo?.tagName || 'nada'}` : temLupa === semBusca ? (semBusca ? 'a lupa numa tela sem busca' : 'o lugar sem a lupa') : '';
    return { ok: !motivo, motivo, temLupa, x: Math.round(r.right), y: Math.round(r.top), largura: Math.round(r.width) };
  }, semBusca);
}

/** As telas em que a lupa não está no mesmo lugar da primeira (no máximo 1 px): `[]` é o certo. */
function foraDoLugar(lugares) {
  const [nome0, l0] = Object.entries(lugares)[0] ?? [];
  if (!l0) return [];
  return Object.entries(lugares)
    .filter(([, l]) => Math.abs(l.x - l0.x) > 1 || Math.abs(l.y - l0.y) > 1 || Math.abs(l.largura - l0.largura) > 1)
    .map(([nome, l]) => `${nome} (${l.x},${l.y}) ≠ ${nome0} (${l0.x},${l0.y})`);
}

/**
 * Nada se sobrepõe (#199; geral no #238). Cada regra diz o que conferir, pelo seletor:
 * - `{ onde, filhos, exceto? }`: os filhos à vista de cada `filhos` não se cruzam (os de classe `exceto`, uma ou uma
 *   lista, ficam de fora);
 * - `{ onde, itens, bloco }`: em cada `bloco`, os `itens` não se cruzam e não saem dele;
 * - `{ onde, inteiros }`: o texto de cada `inteiros` cabe nele, sem corte nem reticências.
 * Devolve a lista do que está errado (vazia é o certo).
 */
function sobreposicoes(p, regras) {
  return p.evaluate((regras) => {
    const r = (e) => e.getBoundingClientRect();
    const visivel = (e) => r(e).width > 0 && r(e).height > 0;
    const cruza = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const dentro = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
    const nome = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`;
    const ruins = [];
    const pares = (els, onde) => {
      const vs = els.filter(visivel);
      for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) if (cruza(r(vs[i]), r(vs[j]))) ruins.push(`${onde}: ${nome(vs[i])} × ${nome(vs[j])}`);
    };
    for (const g of regras) {
      if (g.filhos) for (const pai of document.querySelectorAll(g.filhos)) pares([...pai.children].filter((e) => ![].concat(g.exceto ?? []).some((c) => e.classList.contains(c))), g.onde);
      if (g.bloco)
        for (const b of document.querySelectorAll(g.bloco)) {
          const its = [...b.querySelectorAll(g.itens)];
          pares(its, g.onde);
          for (const c of its) if (visivel(c) && !dentro(r(c), r(b))) ruins.push(`${g.onde}: ${nome(c)} sai do bloco`);
        }
      if (g.inteiros)
        for (const e of document.querySelectorAll(g.inteiros))
          if (visivel(e) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) ruins.push(`${g.onde}: ${nome(e)} cortado ("${e.textContent}")`);
    }
    return ruins;
  }, regras);
}

/** Os riscos retos à vista (#240): o texto riscado usa o risco à mão (o `Riscado`), nunca o `line-through`. Fora o
    que mora dentro do texto do editor (`.texto`, o ProseMirror) e o campo de texto (um <input> não leva o risco). Vazio
    é o certo. */
async function riscosRetos(p) {
  return p.evaluate(() =>
    [...document.querySelectorAll('body *')]
      .filter((e) => !e.closest('.texto, input, textarea') && getComputedStyle(e).textDecorationLine.includes('line-through'))
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      })
      .map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')}: ${e.textContent.trim().slice(0, 40)}`),
  );
}

/* O gesto de lado do trackpad (#230), o mesmo em toda agenda: o arrasto de dois dedos e a inércia que o trackpad manda
   depois, um evento da roda por quadro (o `wheel` de verdade, pelo CDP: o contêiner que rola rola mesmo). */
const ARRASTO_DE_LADO = [3, 6, 12, 20, 28, 30, 30, 26];
const INERCIA_DE_LADO = Array.from({ length: 70 }, (_, i) => Math.max(1, Math.round(24 * 0.95 ** i)));

/** Dois dedos para o lado `sentido` (1: para a direita, a próxima semana) sobre `ponto`, com a inércia. Com `antes`,
    chama-o no meio do arrasto, antes do limiar (para ver o sinal que acompanha o gesto). */
async function gestoDeLado(p, ponto, sentido, { antes, inercia = true } = {}) {
  await p.mouse.move(ponto.x, ponto.y);
  for (const [i, d] of [...ARRASTO_DE_LADO, ...(inercia ? INERCIA_DE_LADO : [])].entries()) {
    if (i === 2 && antes) await antes();
    await p.mouse.wheel(d * sentido, i < ARRASTO_DE_LADO.length ? 1 : 0);
    await p.waitForTimeout(16);
  }
}
/** Dois dedos de cima para baixo (com um pouco de lado) sobre `ponto`. */
async function gestoVertical(p, ponto) {
  await p.mouse.move(ponto.x, ponto.y);
  for (let i = 0; i < 30; i++) {
    await p.mouse.wheel(6, 30);
    await p.waitForTimeout(16);
  }
}
/** O centro de `seletor` na tela (o primeiro que casar). */
async function centroDe(p, seletor) {
  const c = await p.locator(seletor).first().boundingBox();
  return { x: c.x + c.width / 2, y: c.y + Math.min(c.height / 2, 120) };
}
/** O dedo na tela, de `de` até `ate` ({x, y}), em `n` passos de um quadro (o toque de verdade, pelo CDP). */
async function dedoDeLado(p, de, ate, n = 14) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: de.x, y: de.y }] });
  for (let k = 1; k <= n; k++) {
    await p.waitForTimeout(16);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: de.x + ((ate.x - de.x) * k) / n, y: de.y + ((ate.y - de.y) * k) / n }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

/** O pedido vai ao Trello: pelo endereço (o hostname), nunca pelo caminho; o módulo do Vite
    `/src/ui/TrelloEPracasDaConfiguracao.tsx` e as rotas da nossa API não contam. */
const ehPedidoAoTrello = (url) => /(^|\.)trello\.com$/i.test(new URL(url).hostname);

/** Junta, na lista devolvida, os pedidos da página que vão ao Trello (a regra de `ehPedidoAoTrello`). */
function pedidosAoTrello(p) {
  const pedidos = [];
  p.on('request', (r) => ehPedidoAoTrello(r.url()) && pedidos.push(r.url()));
  return pedidos;
}

/**
 * As barras de rolagem por cima de um canto arredondado (#254): cada elemento que rola de verdade (o conteúdo passa da
 * altura, com overflow auto ou scroll e a barra à vista) e cuja borda direita encosta num bloco de raio (o próprio ou
 * um de fora, até o raio de distância) tem que começar e terminar fora da curva. Devolve "classe: em cima (falta N px)";
 * vazio é o certo. Os campos de texto ficam de fora (o raio deles é pequeno e a barra é do sistema).
 */
async function rolagemNosCantos(p) {
  return p.evaluate(() => {
    const fora = [];
    for (const no of document.querySelectorAll('*')) {
      const cs = getComputedStyle(no);
      if (!/auto|scroll/.test(cs.overflowY) || no.tagName === 'TEXTAREA' || no.tagName === 'INPUT') continue;
      if (cs.scrollbarWidth === 'none' || getComputedStyle(no, '::-webkit-scrollbar').display === 'none') continue;
      if (no.scrollHeight <= no.clientHeight + 1) continue;
      const caixa = no.getBoundingClientRect();
      if (caixa.width < 2 || caixa.height < 2 || cs.visibility === 'hidden') continue;
      for (let acima = no; acima && acima !== document.documentElement; acima = acima.parentElement) {
        const as = getComputedStyle(acima);
        const cima = parseFloat(as.borderTopRightRadius) || 0;
        const baixo = parseFloat(as.borderBottomRightRadius) || 0;
        if (cima < 6 && baixo < 6) continue;
        const ab = acima.getBoundingClientRect();
        const direita = ab.right - caixa.right;
        if (direita < 0 || direita > Math.max(cima, baixo)) continue;
        const precisa = (r) => (r > direita ? r - Math.sqrt(Math.max(0, r * r - (r - direita) * (r - direita))) : 0);
        const nome = `${no.tagName.toLowerCase()}${typeof no.className === 'string' && no.className.trim() ? `.${no.className.trim().split(/\s+/).join('.')}` : ''}`;
        if (cima >= 6 && caixa.top - ab.top < precisa(cima) - 1) fora.push(`${nome}: em cima (falta ${Math.round(precisa(cima) - (caixa.top - ab.top))}px)`);
        if (baixo >= 6 && ab.bottom - caixa.bottom < precisa(baixo) - 1) fora.push(`${nome}: embaixo (falta ${Math.round(precisa(baixo) - (ab.bottom - caixa.bottom))}px)`);
        break;
      }
    }
    return fora;
  });
}

/**
 * O movimento de uma vaga (#261), medido a cada quadro enquanto `acao` roda: o tamanho da vaga do `item` (a altura, ou
 * a largura com `eixo: 'x'`; a vaga é o `.vaga-y`/`.vaga-x` em volta do primeiro que casar; sem ele na tela, 0) e o
 * topo (ou a esquerda) do `vizinho`, o primeiro que casar com o seletor (o que vem logo depois e tem que acompanhar).
 * Devolve `{ tamanhos, vizinho }`, um número por quadro, para `vagaSemSalto` julgar. Com `filmar` (uma pasta), grava
 * também os quadros da tela (o screencast do Chromium) nela, para a gravação curta do movimento.
 */
async function movimentoDaVaga(p, { item, vizinho, acao, eixo = 'y', ms = 700, filmar = '' }) {
  const filme = filmar ? await filmarQuadros(p, filmar) : null;
  await p.evaluate(
    ({ item, vizinho, eixo }) => {
      const medida = { tamanhos: [], vizinho: [], tempos: [], animando: [], ligado: true };
      window.__vaga = medida;
      const lado = (r) => (eixo === 'x' ? r.width : r.height);
      const inicio = (r) => (eixo === 'x' ? r.left : r.top);
      const quadro = () => {
        if (!medida.ligado) return;
        const el = document.querySelector(item);
        const vaga = el?.closest('.vaga-y, .vaga-x') ?? el;
        medida.tamanhos.push(vaga ? Math.round(lado(vaga.getBoundingClientRect()) * 10) / 10 : 0);
        medida.tempos.push(Math.round(performance.now()));
        // a vaga com a animação dela (vaga-abrir-* ou vaga-fechar-*) rodando neste quadro
        medida.animando.push(!!vaga?.getAnimations().some((a) => a.playState === 'running' && /^vaga-(abrir|fechar)/.test(a.animationName ?? '')));
        const v = vizinho ? document.querySelector(vizinho) : null;
        medida.vizinho.push(v ? Math.round(inicio(v.getBoundingClientRect()) * 10) / 10 : null);
        requestAnimationFrame(quadro);
      };
      // a primeira medida já, antes da ação: sem ela, a ação ligeira (o movimento reduzido) acaba antes do primeiro quadro
      quadro();
    },
    { item, vizinho, eixo },
  );
  await acao();
  // o item que entra pode chegar uns quadros depois da ação; numa rodada longa, com quadros lentos, isso passava dos
  // `ms` e a medida pegava só zeros ("0 → 0"): a janela conta a partir de quando ele está na tela (no item que sai, ou
  // que já estava, é na hora)
  await p.waitForFunction((sel) => !!document.querySelector(sel), item, { timeout: 5000 }).catch(() => {});
  await p.waitForTimeout(ms);
  await filme?.parar();
  return p.evaluate(() => {
    const m = window.__vaga;
    m.ligado = false;
    delete window.__vaga;
    return { tamanhos: m.tamanhos, vizinho: m.vizinho, tempos: m.tempos, animando: m.animando };
  });
}

/** Grava os quadros da tela em `pasta` (000.png, 001.png…) até `parar()`: o screencast do Chromium, pelo CDP. */
async function filmarQuadros(p, pasta) {
  const { mkdirSync, writeFileSync } = require('node:fs');
  const { join } = require('node:path');
  mkdirSync(pasta, { recursive: true });
  const cdp = await p.context().newCDPSession(p);
  let n = 0;
  cdp.on('Page.screencastFrame', (f) => {
    writeFileSync(join(pasta, `${String(n++).padStart(3, '0')}.png`), Buffer.from(f.data, 'base64'));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await p.waitForTimeout(200);
  return {
    async parar() {
      await cdp.send('Page.stopScreencast').catch(() => {});
      await cdp.detach().catch(() => {});
    },
  };
}

/**
 * O que está errado no movimento medido por `movimentoDaVaga` (vazio é o certo). Com movimento: o tamanho muda e passa
 * por algum valor intermediário (abre ou fecha aos poucos), e o vizinho, quando anda, não anda o caminho todo num quadro
 * só (no máximo 90% dele). O salto de verdade é 0 ou 100%: a margem é para o fim de uma rodada longa, quando o navegador
 * desenha poucos quadros e a animação de 280 ms cabe em dois ou três. Quando a medida pega só o fim (o card
 * redesenhado de uma vez), vale a prova de que a vaga estava animando; o vizinho, aí, só é julgado se nenhum quadro
 * levou mais do que a animação inteira. Com `reduzido`, o contrário: o tamanho vai direto, sem intermediários.
 */
function vagaSemSalto({ tamanhos, vizinho, tempos = [], animando = [] }, { reduzido = false } = {}) {
  const ruins = [];
  const min = Math.min(...tamanhos);
  const max = Math.max(...tamanhos);
  if (max - min < 4) return [`a vaga não mudou de tamanho (${min} → ${max})`];
  const meio = tamanhos.filter((t) => t > min + 1 && t < max - 1).length;
  if (reduzido) {
    if (meio > 0) ruins.push(`com o movimento reduzido, a vaga animou (${meio} quadros no meio: ${tamanhos.join(' ')})`);
    return ruins;
  }
  // poucos quadros: com o navegador ocupado (o card inteiro redesenhado), a medida pode pegar só o fim da animação.
  // Aí vale a prova de que a vaga animou (a animação dela estava rodando num quadro medido) em vez dos valores do meio;
  // o salto de verdade não tem animação nenhuma. #411: com a máquina carregada, quadros de 100 a 650 ms entre duas
  // medidas (o normal é 16 ms); a vaga abre em 280 ms na curva --suave, que passa de 90% antes de 40% do tempo: um quadro
  // de 100 ms (seis perdidos) já esconde quase toda a abertura
  const QUADRO_LONGO_MS = 100;
  const quadroLongo = tempos.slice(1).some((t, i) => t - tempos[i] > QUADRO_LONGO_MS);
  const animou = animando.some(Boolean);
  if (meio < 1 && !animou) ruins.push(`a vaga pulou de ${min} para ${max} sem passar pelo meio (${tamanhos.join(' ')})`);
  const vs = vizinho.filter((v) => v !== null);
  if (vs.length > 1 && !(quadroLongo && animou)) {
    const caminho = Math.max(...vs) - Math.min(...vs);
    const passos = vs.slice(1).map((v, i) => Math.abs(v - vs[i]));
    const maior = Math.max(...passos);
    if (caminho > 4 && maior > caminho * 0.9) ruins.push(`o vizinho pulou ${maior}px de ${caminho}px num quadro (${vs.join(' ')}; os quadros em ms: ${tempos.slice(1).map((t, i) => t - tempos[i]).join(' ')}; animou: ${animou})`);
  }
  return ruins;
}

/** Os textos à vista numa letra à mão (a Caveat ou uma cursiva), com a classe de onde estão (#262). Vazio é o certo. */
async function letraAMao(p) {
  return p.evaluate(() => {
    const fora = new Set();
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const e = n.parentElement;
      if (!e || !n.nodeValue.trim()) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (/caveat|cursive/i.test(getComputedStyle(e).fontFamily)) fora.add(`${e.tagName.toLowerCase()}.${[...e.classList].join('.')}`);
    }
    return [...fora];
  });
}

/**
 * Os textos à vista inclinados (#262): o elemento que tem o texto, girado pelo próprio `transform` (ou pelo `rotate`)
 * em mais de meio grau (fora dos múltiplos de 90°, o texto de pé), parado (a animação que passa, como o pulinho do ícone, não conta: só o que fica). Os desenhos
 * (o texto dentro de um SVG) ficam de fora. Vazio é o certo.
 */
async function textosInclinados(p) {
  return p.evaluate(() => {
    const fora = new Set();
    const andar = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const e = n.parentElement;
      if (!e || !n.nodeValue.trim() || e.closest('svg')) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      for (let x = e; x && x !== document.body; x = x.parentElement) {
        const c = getComputedStyle(x);
        if (c.animationName !== 'none' && c.animationPlayState === 'running' && x.getAnimations().some((a) => a.playState === 'running')) continue;
        const m = c.transform === 'none' ? null : new DOMMatrixReadOnly(c.transform);
        // o texto deitado de pé (o nome da coluna fina: writing-mode com o giro de 180°) é um múltiplo de 90°, não torto
        const torto = (graus) => {
          const resto = Math.abs(graus) % 90;
          return Math.min(resto, 90 - resto) > 0.5;
        };
        const giro = m ? (Math.atan2(m.b, m.a) * 180) / Math.PI : 0;
        const proprio = c.rotate && c.rotate !== 'none' ? parseFloat(c.rotate) : 0;
        if (torto(giro) || torto(proprio)) {
          fora.add(`${x.tagName.toLowerCase()}.${[...x.classList].join('.')}${x === e ? '' : ` (de ${e.tagName.toLowerCase()}.${[...e.classList].join('.')})`}`);
          break;
        }
        // só o próprio elemento e os de cima até o primeiro bloco: o cartão girado inteiro (o cartaz) é um objeto
        if (c.display === 'block' || c.display === 'flex' || c.display === 'grid') break;
      }
    }
    return [...fora];
  });
}

/** A EscolhaNoBalao (#264, no lugar do <select> do navegador): `alvo` é a pílula (pelo rótulo) ou algo em volta dela;
    abre o balão e escolhe a opção pelo valor (`data-valor`) ou, com `{ label }`, pelo nome. */
async function escolherNoBalao(alvo, opcao) {
  const botao = (await alvo.evaluate((e) => e.matches('.escolha-no-balao'))) ? alvo : alvo.locator('.escolha-no-balao').first();
  const balao = botao.page().locator('.escolha-no-balao-lista:not([inert])');
  // a linha que acabou de mudar de lugar (a vaga que fecha e a que abre) pode trocar de nó no meio do clique: tenta de novo
  for (let vez = 0; ; vez++) {
    await botao.click();
    try {
      await balao.waitFor({ timeout: 2000 });
      break;
    } catch (e) {
      if (vez >= 3) throw e;
    }
  }
  const item = typeof opcao === 'string' ? balao.locator(`button[data-valor="${opcao}"]`) : balao.locator('li button').filter({ has: botao.page().locator('.n', { hasText: new RegExp(`^${opcao.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }) });
  await item.first().click();
  await balao.waitFor({ state: 'detached' });
}
/** O nome à vista na pílula da EscolhaNoBalao ("Escolha…" sem nada) e as opções do balão (abre e fecha). */
async function valorDoBalao(alvo) {
  const botao = (await alvo.evaluate((e) => e.matches('.escolha-no-balao'))) ? alvo : alvo.locator('.escolha-no-balao').first();
  return (await botao.locator('.escolha-no-balao-valor').textContent()).trim();
}
async function opcoesDoBalao(alvo) {
  const botao = (await alvo.evaluate((e) => e.matches('.escolha-no-balao'))) ? alvo : alvo.locator('.escolha-no-balao').first();
  await botao.click();
  const balao = botao.page().locator('.escolha-no-balao-lista:not([inert])');
  await balao.waitFor();
  const nomes = await balao.locator('li button .n').allTextContents();
  await botao.page().keyboard.press('Escape');
  await balao.waitFor({ state: 'detached' });
  // o botão ignora o clique em até 250 ms depois de fechar o balão (#509): quem abre de novo espera passar
  await botao.page().waitForTimeout(300);
  return nomes;
}

/**
 * #296: o botão que estica para além do que tem dentro centra o que tem dentro (o texto e o ícone), como o principal do
 * card aberto. Para cada `.botao` à vista dentro de `raiz` (o seletor; o documento inteiro sem ele) que estica além do
 * conteúdo e do recuo, mede o centro do conteúdo (o `Range` do botão: o texto e o ícone juntos) contra o centro do botão.
 * Devolve os que passam de 1 px, com o texto e a diferença; a lista vazia é o certo.
 */
async function botoesDescentrados(p, raiz = null) {
  return p.evaluate((sel) => {
    const base = sel ? document.querySelector(sel) : document;
    if (!base) return [`sem ${sel}`];
    return [...base.querySelectorAll('.botao')].flatMap((b) => {
      const r = b.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') return [];
      const faixa = document.createRange();
      faixa.selectNodeContents(b);
      const c = faixa.getBoundingClientRect();
      // só o que estica: a sobra além do recuo e da borda (o botão na largura do texto não conta)
      const cs = getComputedStyle(b);
      const recuo = ['paddingLeft', 'paddingRight', 'borderLeftWidth', 'borderRightWidth'].reduce((t, k) => t + parseFloat(cs[k]), 0);
      if (!c.width || r.width - c.width - recuo < 2) return [];
      const dif = (c.left + c.width / 2) - (r.left + r.width / 2);
      return Math.abs(dif) > 1 ? [`${b.textContent.trim()} (${dif.toFixed(1)} px)`] : [];
    });
  }, raiz);
}

/**
 * Os botões lado a lado escrevem na mesma linha de base (#645). Compara cada par de botões de uma fileira (o pai comum a
 * no máximo dois níveis, os centros à mesma altura) pela linha de base do texto, e não pela caixa: o topo da letra (o
 * `Range`) mais a subida da fonte. Só o texto de uma linha, e só a mesma
 * fonte (o principal do Retrô é uma letra pixel menor, no meio do botão). Devolve os pares com mais de 0,3 px de diferença; a lista
 * vazia é o certo.
 */
async function linhasDeBaseTortas(p) {
  return p.evaluate(() => {
    const tela = document.createElement('canvas').getContext('2d');
    const botoes = [...document.querySelectorAll('.botao, .botao-texto')].flatMap((b) => {
      const caixa = b.getBoundingClientRect();
      if (caixa.width < 1 || caixa.height < 1 || b.closest('.saindo, [inert]') || !b.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return [];
      const andar = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      for (let n = andar.nextNode(); n; n = andar.nextNode()) {
        if (!n.nodeValue.trim()) continue;
        const faixa = document.createRange();
        faixa.selectNodeContents(n);
        const [letra, outra] = faixa.getClientRects();
        if (!letra || outra || letra.width < 2) continue;
        const c = getComputedStyle(n.parentElement);
        tela.font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
        return [{ b, nome: n.nodeValue.trim(), fonte: c.fontFamily, meio: caixa.top + caixa.height / 2, base: letra.top + Math.round(tela.measureText('H').fontBoundingBoxAscent) }];
      }
      return [];
    });
    const perto = (a, b) => [a.parentElement, a.parentElement?.parentElement].some((pai) => pai && [b.parentElement, b.parentElement?.parentElement].includes(pai));
    return botoes.flatMap((a, i) =>
      botoes
        .slice(i + 1)
        .filter((b) => a.fonte === b.fonte && perto(a.b, b.b) && !a.b.contains(b.b) && Math.abs(a.meio - b.meio) <= 4 && Math.abs(a.base - b.base) > 0.3)
        .map((b) => `"${a.nome}" em ${a.base.toFixed(2)} e "${b.nome}" em ${b.base.toFixed(2)} (${a.b.className} | ${b.b.className})`),
    );
  });
}

/**
 * #348: o texto dos botões inteiro, sem a descida das letras (g, j, p, q, y) nem o topo cortados. Para cada botão à vista
 * (`button`, `.botao`, `[role="button"]` e os links que se expandem), mede a caixa de cada texto (o `Range`: a altura da
 * letra, da subida à descida da fonte) contra a caixa visível: a de todo pai do texto que corta na altura (o
 * `overflow-y` que não é `visible`), até o próprio botão. Só na altura: o corte de lado é do texto que se abre ou da
 * reticência (o `overflow: clip visible`). Devolve os que passam de 0,5 px, com o texto e quanto; a lista vazia é o certo.
 */
async function textoCortadoNosBotoes(p, raiz = null) {
  return p.evaluate((sel) => {
    const base = sel ? document.querySelector(sel) : document;
    if (!base) return [`sem ${sel}`];
    const aVista = (e) => {
      for (let x = e; x && x.nodeType === 1; x = x.parentElement) {
        const c = getComputedStyle(x);
        if (c.display === 'none' || c.visibility === 'hidden' || Number(c.opacity) < 0.05) return false;
      }
      return true;
    };
    // só o corte na altura conta (o `overflow: clip visible` corta de lado e deixa a altura livre)
    const corta = (e) => getComputedStyle(e).overflowY !== 'visible';
    const cortaDeLado = (e) => getComputedStyle(e).overflowX !== 'visible';
    const botoes = [...base.querySelectorAll('button, .botao, [role="button"], a.botao-que-se-expande')];
    return botoes.flatMap((b) => {
      const rb = b.getBoundingClientRect();
      if (rb.width < 1 || rb.height < 1 || !aVista(b)) return [];
      const andar = document.createTreeWalker(b, NodeFilter.SHOW_TEXT);
      const erros = [];
      for (let n = andar.nextNode(); n; n = andar.nextNode()) {
        if (!n.nodeValue.trim() || !n.parentElement || !aVista(n.parentElement)) continue;
        // o texto só para o leitor de tela (a caixa de 1 px, recortada: `.dock-so-leitor`) não é de ver
        const dono = n.parentElement.getBoundingClientRect();
        if (dono.width <= 1 && dono.height <= 1) continue;
        const faixa = document.createRange();
        faixa.selectNodeContents(n);
        const t = faixa.getBoundingClientRect();
        if (t.width < 1 || t.height < 1) continue;
        // a caixa visível: a de cada um que corta, do pai do texto até o próprio botão (o botão que não corta deixa a
        // letra passar da borda sem cortar nada)
        let topo = -Infinity;
        let fundo = Infinity;
        let largura = rb.width;
        let quem = '';
        for (let x = n.parentElement; x && x !== b.parentElement; x = x.parentElement) {
          if (cortaDeLado(x)) largura = Math.min(largura, x.getBoundingClientRect().width);
          if (!corta(x)) continue;
          const r = x.getBoundingClientRect();
          const c = getComputedStyle(x);
          const t2 = r.top + parseFloat(c.borderTopWidth);
          const f2 = r.bottom - parseFloat(c.borderBottomWidth);
          if (t2 > topo || f2 < fundo) quem = String(x.className).trim() ? `.${String(x.className).trim().split(/\s+/).join('.')}` : x.tagName.toLowerCase();
          topo = Math.max(topo, t2);
          fundo = Math.min(fundo, f2);
        }
        // o texto que se abre ainda fechado (a caixa sem largura) não está à vista
        if (largura < 1) continue;
        const cima = topo - t.top;
        const baixo = t.bottom - fundo;
        const cortes = [cima > 0.5 && `topo ${cima.toFixed(1)} px`, baixo > 0.5 && `descida ${baixo.toFixed(1)} px`].filter(Boolean);
        if (cortes.length && quem) erros.push(`${(b.getAttribute('aria-label') || b.textContent).trim().slice(0, 40)} [${n.nodeValue.trim().slice(0, 20)}] (${cortes.join(', ')}, por ${quem})`);
      }
      return erros;
    });
  }, raiz);
}

/**
 * As bolas do logo inteiras (#343): para cada bola (`.bolas-do-logo .bola`), a caixa visível é a caixa inteira. Nenhum
 * ancestral a corta (o corte de cada eixo, `overflow-x` e `overflow-y`, só no eixo dele) e nada pinta por cima dela: o
 * globo é o primeiro na pilha no ponto de baixo, no do meio e nos dos lados (a barra do roteiro, presa no alto com o
 * fundo dela, cobria a ponta da bola na revisão). Devolve o que está errado, uma frase por bola.
 */
async function bolasCortadas(p) {
  return p.evaluate(() => {
    const fora = [];
    for (const [i, g] of [...document.querySelectorAll('.bolas-do-logo .bola')].entries()) {
      const globo = g.querySelector('.globo');
      const r = (globo ?? g).getBoundingClientRect();
      if (!r.width) continue;
      let v = { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
      for (let a = g.parentElement; a && a !== document.documentElement; a = a.parentElement) {
        const cs = getComputedStyle(a);
        const c = a.getBoundingClientRect();
        if (cs.overflowX !== 'visible') v = { ...v, left: Math.max(v.left, c.left), right: Math.min(v.right, c.right) };
        if (cs.overflowY !== 'visible') v = { ...v, top: Math.max(v.top, c.top), bottom: Math.min(v.bottom, c.bottom) };
      }
      if (v.bottom < r.bottom - 0.5 || v.top > r.top + 0.5 || v.left > r.left + 0.5 || v.right < r.right - 0.5) fora.push(`bola ${i + 1}: cortada por um ancestral`);
      const cx = (r.left + r.right) / 2;
      const cy = (r.top + r.bottom) / 2;
      for (const [x, y, onde] of [[cx, r.bottom - 1.5, 'embaixo'], [cx, cy, 'no meio'], [r.left + 1.5, cy, 'à esquerda'], [r.right - 1.5, cy, 'à direita']]) {
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        const primeiro = document.elementsFromPoint(x, y)[0];
        if (primeiro && !primeiro.closest('.bolas-do-logo')) fora.push(`bola ${i + 1}: coberta ${onde} por ${primeiro.tagName.toLowerCase()}.${String(primeiro.className).trim().split(/\s+/).join('.')}`);
      }
    }
    return fora;
  });
}

/**
 * Os sublinhados parados nos botões e links de texto (#469, a regra do #300 no app todo): nenhum botão ou link (nem
 * o que ele tem dentro) com o sublinhado sem o hover e sem o foco. Ficam de fora os sublinhados com significado, na
 * `EXCECOES_DO_SUBLINHADO`. Antes de medir, o mouse sai de cima e o foco sai de tudo. Vazio é o certo.
 */
const EXCECOES_DO_SUBLINHADO = [
  'u.arte', // o trecho de arte do roteiro (e o da vitrine)
  '.bf-arte', // o trecho de arte na lista das artes do roteiro
  '.texto, .texto-escrita, .ProseMirror, [contenteditable="true"]', // o texto do roteiro (a locação, a arte, o palpite)
  '.cu-descricao-texto', // os links dentro do texto que a pessoa escreveu (a descrição do card)
  '.prazo-calendario-dia.hoje', // o dia de hoje no calendário do prazo
  '.sufixo-versoes.desconhecido', // o código de versão desconhecido (pontilhado)
  '.achou', // o trecho achado pela busca
];
async function sublinhadosParados(p) {
  await p.mouse.move(0, 0);
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  return p.evaluate((excecoes) => {
    const fora = excecoes.join(', ');
    const achados = new Set();
    for (const alvo of document.querySelectorAll('button, a[href], [role="button"], [role="link"]')) {
      const r = alvo.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      for (const e of [alvo, ...alvo.querySelectorAll('*')]) {
        if (e.closest(fora)) continue;
        if (!getComputedStyle(e).textDecorationLine.includes('underline')) continue;
        const nome = `${alvo.tagName.toLowerCase()}.${String(alvo.className).trim().split(/\s+/).join('.')}${e === alvo ? '' : ` > ${e.tagName.toLowerCase()}`} "${(alvo.textContent || '').trim().slice(0, 30)}"`;
        achados.add(nome);
        break;
      }
    }
    return [...achados];
  }, EXCECOES_DO_SUBLINHADO);
}

module.exports = { semCheckVerde, semUnha, semRolagemDeLado, linhasDeBaseTortas, sublinhadosParados, EXCECOES_DO_SUBLINHADO, textoCortadoNosBotoes, bolasCortadas, botoesDescentrados, escolherNoBalao, valorDoBalao, opcoesDoBalao, letraAMao, textosInclinados, movimentoDaVaga, vagaSemSalto, rolagemNosCantos, checksVerdes, lugarDaLupa, foraDoLugar, sobreposicoes, riscosRetos, ehPedidoAoTrello, pedidosAoTrello, gestoDeLado, gestoVertical, centroDe, dedoDeLado };

/**
 * #441: os itens do menu "…" do card aberto (Abrir no Trello, Apagar): abre, lê e fecha no Esc (o card fica aberto).
 * Sem o botão (nada no menu), a lista vazia.
 * @returns {Promise<{ nome: string, href: string | null, desligado: boolean }[]>}
 */
async function itensDoMenuDoCard(painel) {
  const botao = painel.locator('.cu-mais-acoes');
  if (!(await botao.count())) return [];
  await botao.click();
  const p = painel.page();
  const menu = p.getByRole('menu', { name: 'Mais ações do card' });
  await menu.waitFor();
  const itens = await menu.getByRole('menuitem').evaluateAll((l) => l.map((e) => ({ nome: e.textContent.trim(), href: e.getAttribute('href'), desligado: !!e.disabled, alvo: e.getAttribute('target') })));
  await p.keyboard.press('Escape');
  await menu.waitFor({ state: 'detached' });
  return itens;
}
/** #441: escolhe um item do menu "…" do card aberto. */
async function noMenuDoCard(painel, nome) {
  await painel.locator('.cu-mais-acoes').click();
  await painel.page().getByRole('menu', { name: 'Mais ações do card' }).getByRole('menuitem', { name: nome }).click();
}
module.exports.itensDoMenuDoCard = itensDoMenuDoCard;
module.exports.noMenuDoCard = noMenuDoCard;

/**
 * O contraste (WCAG) da cor `prop` do elemento contra o fundo de verdade atrás dele (auditoria do card, 12/12/2026): a
 * cor com a transparência e a opacidade dele e dos pais, o fundo com as camadas tingidas até a primeira opaca. `contra`
 * é o seletor do ancestral de quem o fundo conta (o card, o trilho da barra); sem ele, o pai.
 * @returns {Promise<number>}
 */
function contrasteNoFundo(l, { prop = 'color', contra = '' } = {}) {
  return l.evaluate(
    (el, [prop, contra]) => {
      const tela = document.createElement('canvas');
      tela.width = tela.height = 1;
      const cx = tela.getContext('2d', { willReadFrequently: true });
      const rgba = (c) => {
        if (!c || c === 'transparent') return [0, 0, 0, 0];
        cx.clearRect(0, 0, 1, 1);
        cx.fillStyle = '#000';
        cx.fillStyle = c;
        cx.fillRect(0, 0, 1, 1);
        const d = cx.getImageData(0, 0, 1, 1).data;
        return [d[0], d[1], d[2], d[3] / 255];
      };
      const sobre = (t, b) => {
        const a = t[3] + b[3] * (1 - t[3]);
        return a ? [0, 1, 2].map((i) => (t[i] * t[3] + b[i] * b[3] * (1 - t[3])) / a).concat(a) : [0, 0, 0, 0];
      };
      const lum = ([r, g, b]) => [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
      const base = contra ? el.closest(contra) : el.parentElement;
      const camadas = [];
      for (let n = base; n && n.nodeType === 1; n = n.parentElement) {
        const c = rgba(getComputedStyle(n).backgroundColor);
        if (c[3] > 0) camadas.push(c);
        if (c[3] >= 1) break;
      }
      let fundo = sobre(rgba(getComputedStyle(document.body).backgroundColor), [255, 255, 255, 1]);
      for (const c of camadas.reverse()) fundo = sobre(c, fundo);
      const cor = rgba(getComputedStyle(el)[prop]);
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) cor[3] *= parseFloat(getComputedStyle(n).opacity);
      const [a, b] = [lum(sobre(cor, fundo)), lum(fundo)].sort((x, y) => y - x);
      return +((a + 0.05) / (b + 0.05)).toFixed(2);
    },
    [prop, contra],
  );
}

/**
 * A área de toque de verdade (auditoria do card, 12/12/2026): do centro do elemento até onde o `elementFromPoint` ainda
 * cai nele ou num filho, em cada eixo. Conta o `::after` que aumenta a área e desconta o vizinho que fica por cima.
 * Rola o elemento para o meio da tela antes.
 * @returns {Promise<{ w: number, h: number }>}
 */
async function areaDeToque(l) {
  await l.evaluate((e) => e.scrollIntoView({ block: 'center', inline: 'nearest' }));
  return l.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const dentro = (px, py) => {
      const e = document.elementFromPoint(px, py);
      return !!e && (e === el || el.contains(e));
    };
    const ate = (dx, dy) => {
      let k = 0;
      while (k < 40 && dentro(x + dx * (k + 0.5), y + dy * (k + 0.5))) k++;
      return k;
    };
    return dentro(x, y) ? { w: ate(1, 0) + ate(-1, 0), h: ate(0, 1) + ate(0, -1) } : { w: 0, h: 0 };
  });
}

module.exports.contrasteNoFundo = contrasteNoFundo;
module.exports.areaDeToque = areaDeToque;

/**
 * O contraste que se vê (#625): a opacidade somada do elemento com a de todos os pais, e o contraste lido do pixel da
 * captura (o fundo é a cor mais comum do recorte; o traço, o pixel de maior contraste com ela). Pega o que a cor
 * calculada não vê: a opacidade de um pai, o filtro, o movimento que não parou. Espera os movimentos acabarem.
 */
async function contrasteNoPixel(p, alvo) {
  await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.timeline === document.timeline && a.effect?.getComputedTiming().endTime !== Infinity && !a.effect?.target?.classList?.contains('desfazer-trilho')).map((a) => a.finished.catch(() => {}))));
  const opacidade = await alvo.evaluate((e) => {
    let o = 1;
    for (let x = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity);
    return o;
  });
  // o `clip` da janela, e não a captura do elemento, que numa tela comprida redimensiona a janela e reinicia o movimento
  const png = (await p.screenshot({ clip: await alvo.boundingBox() })).toString('base64');
  const contraste = await p.evaluate(async (dados) => {
    const im = new Image();
    im.src = `data:image/png;base64,${dados}`;
    await im.decode();
    const tela = document.createElement('canvas');
    tela.width = im.width;
    tela.height = im.height;
    const cx = tela.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    const d = cx.getImageData(0, 0, im.width, im.height).data;
    const quantas = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const k = `${d[i]},${d[i + 1]},${d[i + 2]}`;
      quantas.set(k, (quantas.get(k) ?? 0) + 1);
    }
    const lum = (k) => k.split(',').map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((t, v, i) => t + v * [0.2126, 0.7152, 0.0722][i], 0);
    const fundo = lum([...quantas].sort((a, b) => b[1] - a[1])[0][0]);
    return Math.max(...[...quantas.keys()].map((k) => (Math.max(lum(k), fundo) + 0.05) / (Math.min(lum(k), fundo) + 0.05)));
  }, png);
  return { opacidade, contraste };
}
module.exports.contrasteNoPixel = contrasteNoPixel;

/** Quanto sobra em cima e embaixo da letra (os pixels com tinta, não a caixa) dentro de `caixa`, em px. Mede um texto só de
    maiúsculas sem perna e devolve o de antes. */
async function folgaDaLetra(p, letra, caixa) {
  const alvo = p.locator(letra).first();
  await alvo.scrollIntoViewIfNeeded();
  await p.mouse.move(1, 1);
  const antes = await alvo.evaluate((e) => {
    const texto = e.firstChild.data;
    e.firstChild.data = 'HEH';
    return texto;
  });
  await p.waitForTimeout(300);
  const clip = await alvo.evaluate((e, c) => {
    const r = document.createRange();
    r.selectNodeContents(e);
    const { left, width } = r.getBoundingClientRect();
    const dentro = e.closest(c);
    return { x: left, y: dentro.getBoundingClientRect().top + dentro.clientTop, width, height: dentro.clientHeight };
  }, caixa);
  const png = (await p.screenshot({ clip })).toString('base64');
  await alvo.evaluate((e, texto) => (e.firstChild.data = texto), antes);
  return p.evaluate(async ([dados, altura]) => {
    const im = new Image();
    im.src = `data:image/png;base64,${dados}`;
    await im.decode();
    const tela = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height });
    const cx = tela.getContext('2d', { willReadFrequently: true });
    cx.drawImage(im, 0, 0);
    // a 1ª e a última linha da captura podem pegar um pedaço da borda
    const papel = cx.getImageData(0, 2, 1, 1).data[0];
    const tinta = [];
    for (let y = 2; y < im.height - 2; y++) if (cx.getImageData(0, y, im.width, 1).data.some((v, i) => i % 4 === 0 && Math.abs(v - papel) > 60)) tinta.push(y);
    const escala = im.height / altura;
    return { emCima: tinta[0] / escala, embaixo: (im.height - 1 - tinta.at(-1)) / escala };
  }, [png, clip.height]);
}
module.exports.folgaDaLetra = folgaDaLetra;

/**
 * Vai às Preferências pelo menu do perfil aberto: a linha é a "Configuração" (que abre nelas ou, no celular, na lista
 * das páginas) ou, para quem só tem elas, "Preferências". Devolve quantos passos do histórico o voltar precisa.
 */
async function irAsPreferencias(p) {
  const linha = p.locator('.perfil-painel .perfil-link', { hasText: /^\s*(Configuração|Preferências)\s*$/ });
  await linha.click();
  const pagina = p.locator('.cfg[data-pagina="preferencias"]');
  const naLista = p.locator('.cfg-pag[data-pagina="preferencias"]');
  await pagina.or(naLista).first().waitFor();
  if (await pagina.count()) return 1;
  await naLista.click();
  return 2;
}
module.exports.irAsPreferencias = irAsPreferencias;

/** A caixinha do desfazer fecha sozinha em 8 s de relógio (PRAZO_DO_DESFAZER): quem clica nela depois de conferir o resto
    perdia a corrida na máquina cheia. Aqui a página não conta esse prazo. Antes do `goto`; onde se confere que a
    caixinha fecha sozinha, não se chama. */
module.exports.segurarOPrazoDoDesfazer = (ctx) =>
  ctx.addInitScript(() => {
    const original = window.setTimeout.bind(window);
    window.__prazosSegurados = 0;
    window.setTimeout = (f, ms, ...resto) => (ms === 8000 ? (window.__prazosSegurados++, 0) : original(f, ms, ...resto));
  });

/** O Desfazer da caixinha, numa página com o prazo segurado. */
module.exports.desfazerNaCaixinha = async (p) => {
  await p.locator('.desfazer').getByRole('button', { name: 'Desfazer' }).click();
  if (!(await p.evaluate(() => window.__prazosSegurados))) throw new Error('o prazo da caixinha não foi segurado (se o PRAZO_DO_DESFAZER mudar, mude no coerencia.cjs)');
};
