import { blocoAVista } from '../modelo/trocaDaFolha';

/* A rolagem ancorada (#393): numa troca que rearruma o texto (Texto ⇄ Colunas na escrita, Coluna ⇄ Página na revisão), o
   bloco que estava à vista continua no mesmo lugar da tela. Antes da troca, guarda o bloco do alto da área à vista e
   onde ele estava; depois, rola a página o tanto que ele andou, de uma vez (o movimento fica com a animação). */

export interface Ancora {
  el: HTMLElement;
  topo: number;
}

/** O alto da área à vista: embaixo do topo preso da página (o mesmo do minimapa). */
export const linhaDaTela = () => Math.max(0, document.querySelector('.pagina .topo')?.getBoundingClientRect().bottom ?? 0);

/**
 * O bloco à vista entre os `blocos` (os de cima do texto, em ordem) e onde ele está agora.
 * @param preferido o bloco em que a pessoa está (o do cursor), quando ele está na tela: é ele que não pode sair do lugar
 * @param noMeio procura o bloco do meio da área à vista, e não o do alto (19/12/2026, Jean: "alternar entre escrita e
 *   decupagem dá um pulo na tela"): o trecho que se lê fica onde está, e o que sobe ou desce é o resto
 */
export function acharAncora(blocos: readonly HTMLElement[], { preferido = null, noMeio = false }: { preferido?: HTMLElement | null; noMeio?: boolean } = {}): Ancora | null {
  const alto = linhaDaTela();
  if (preferido && blocos.includes(preferido)) {
    const r = preferido.getBoundingClientRect();
    if (r.bottom > alto && r.top < innerHeight) return { el: preferido, topo: r.top };
  }
  const caixas = blocos.map((el) => el.getBoundingClientRect());
  const i = blocoAVista(caixas.map((r) => ({ topo: r.top, fim: r.bottom })), noMeio ? (alto + innerHeight) / 2 : alto);
  return i < 0 ? null : { el: blocos[i], topo: caixas[i].top };
}

/** Rola o tanto que a âncora andou: ela volta ao lugar da tela em que estava. Devolve quanto rolou. */
export function manterAncora(a: Ancora | null): number {
  if (!a?.el.isConnected) return 0;
  const delta = a.el.getBoundingClientRect().top - a.topo;
  if (Math.abs(delta) < 0.5) return 0;
  const antes = scrollY;
  scrollTo({ top: antes + delta, behavior: 'instant' as ScrollBehavior });
  return scrollY - antes;
}
