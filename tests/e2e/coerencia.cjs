// As conferências de coerência entre as telas (#171), para os e2e de cada tela usarem as mesmas:
// - nada de check verde: o estado vai na bolinha (BolinhaDeEstado), nunca num ✓ em --ok;
// - a lupa no lugar de todas (#209): na barra do topo do app (.barra-topo), à esquerda do perfil, na mesma posição (x e
//   y) em todas as telas, no computador e no celular. A tela sem busca guarda o lugar dela (.lupa-do-topo vazia).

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

module.exports = { checksVerdes, lugarDaLupa, foraDoLugar, ehPedidoAoTrello, pedidosAoTrello, gestoDeLado, gestoVertical, centroDe, dedoDeLado };
