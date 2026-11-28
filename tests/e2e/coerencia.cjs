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

/** O pedido vai ao Trello: pelo endereço (o hostname), nunca pelo caminho; o módulo do Vite
    `/src/ui/TrelloEPracasDaConfiguracao.tsx` e as rotas da nossa API não contam. */
const ehPedidoAoTrello = (url) => /(^|\.)trello\.com$/i.test(new URL(url).hostname);

/** Junta, na lista devolvida, os pedidos da página que vão ao Trello (a regra de `ehPedidoAoTrello`). */
function pedidosAoTrello(p) {
  const pedidos = [];
  p.on('request', (r) => ehPedidoAoTrello(r.url()) && pedidos.push(r.url()));
  return pedidos;
}

module.exports = { checksVerdes, lugarDaLupa, foraDoLugar, ehPedidoAoTrello, pedidosAoTrello };
