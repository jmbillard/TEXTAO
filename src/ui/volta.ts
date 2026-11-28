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
