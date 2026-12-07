import { useEffect } from 'react';

/* A volta para a tela de onde o roteiro foi aberto (#228; a regra em modelo/voltaDoRoteiro.ts). A tela que tem uma
   ficha aberta a anuncia aqui (`useFichaParaAVolta`), para o App guardar junto com o endereço e a rolagem; na volta, o
   App devolve a `Volta` à tela, que rola até onde estava e abre a ficha de novo. */

/** O que a tela de origem refaz na volta: a rolagem da página e a ficha aberta (o id da linha), se havia. */
export interface Volta {
  rolagem: number;
  ficha?: string;
}

let fichaAgora: string | undefined;

/** A ficha aberta na tela agora (o id da linha), para guardar com a origem. */
export const fichaAberta = () => fichaAgora;

/** A tela anuncia a ficha que está aberta (undefined: nenhuma). */
export function useFichaParaAVolta(id: string | undefined) {
  useEffect(() => {
    fichaAgora = id;
    return () => {
      if (fichaAgora === id) fichaAgora = undefined;
    };
  }, [id]);
}

/** Rola a página até `rolagem` assim que ela tem altura para isso (a tela ainda lendo cresce depois); desiste em 3 s. */
export function rolarQuandoCouber(rolagem: number, depois?: () => void) {
  const desde = performance.now();
  const tentar = () => {
    const cabe = document.documentElement.scrollHeight - innerHeight >= rolagem - 1;
    if (!cabe && performance.now() - desde < 3000) return void requestAnimationFrame(tentar);
    window.scrollTo(0, rolagem);
    depois?.();
  };
  requestAnimationFrame(tentar);
}

/** #507: a rolagem das áreas que rolam dentro da tela (não a da página): por chave, a de cima e a do lado. */
export type Rolagens = Record<string, { top: number; left: number }>;

/** A chave de uma área que rola: a primeira classe dela e o `data-praca` do bloco em que está (a coluna de cada praça). */
const chaveDaArea = (el: Element) => `${el.closest<HTMLElement>('[data-praca]')?.dataset.praca ?? ''}|${el.classList[0] ?? el.tagName}`;

/**
 * #507: guarda em `rolagens` a rolagem de cada área que rola dentro de `raiz` (as praças para o lado, a coluna de cada
 * praça), enquanto a pessoa rola; devolve o que para de guardar.
 */
export function guardarRolagens(raiz: HTMLElement, rolagens: Rolagens) {
  const rolou = (e: Event) => {
    const el = e.target;
    if (!(el instanceof Element) || !raiz.contains(el)) return;
    rolagens[chaveDaArea(el)] = { top: el.scrollTop, left: el.scrollLeft };
  };
  raiz.addEventListener('scroll', rolou, { capture: true, passive: true });
  return () => raiz.removeEventListener('scroll', rolou, { capture: true });
}

/** #507: refaz em `raiz` a rolagem guardada de cada área (a que não está na tela agora fica de fora). */
export function refazerRolagens(raiz: HTMLElement, rolagens: Rolagens) {
  // só as áreas com a classe de alguma guardada (não a tela inteira, com centenas de cards)
  const classes = [...new Set(Object.keys(rolagens).map((k) => k.slice(k.indexOf('|') + 1)))].filter((c) => /^[\w-]+$/.test(c));
  if (!classes.length) return;
  for (const el of raiz.querySelectorAll(classes.map((c) => `.${c}`).join(', '))) {
    const r = rolagens[chaveDaArea(el)];
    if (!r) continue;
    el.scrollTop = r.top;
    el.scrollLeft = r.left;
  }
}
