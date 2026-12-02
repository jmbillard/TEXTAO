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

/** O bloco à vista entre os `blocos` (os de cima do texto, em ordem) e onde ele está agora. */
export function acharAncora(blocos: readonly HTMLElement[]): Ancora | null {
  const caixas = blocos.map((el) => el.getBoundingClientRect());
  const i = blocoAVista(caixas.map((r) => ({ topo: r.top, fim: r.bottom })), linhaDaTela());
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
