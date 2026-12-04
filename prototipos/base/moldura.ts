/* A ponte entre o protótipo em React e a moldura (#446). O `runtime.js` da moldura (injetado pelo `montar.mjs`) guarda
   a tela, a alternativa e o tema; aqui, a tela e a alternativa viram estado do React, e `ir` troca a tela (o aparelho
   clicado anima, os outros acompanham em silêncio). Menus, abas e campos são estado local do componente: nunca `ir`. */
import { useSyncExternalStore } from 'react';

interface Como {
  silencioso: boolean;
  inicio: boolean;
  cena: string | null;
  alt: string | null;
}
interface Runtime {
  tela: string;
  ao(tipo: 'tela' | 'alt', f: (nova: string, anterior: string | null, como: Como) => void): void;
  ir(tela: string): void;
  animar(el: Element | null, classe: string): void;
}
declare global {
  interface Window {
    Moldura?: Runtime;
  }
}

/** O estado que a moldura manda: a tela (a rota), a cena do começo e a alternativa. */
interface Estado {
  tela: string;
  cena: string | null;
  alt: string | null;
}
let estado: Estado = { tela: '', cena: null, alt: null };
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

const m = typeof window !== 'undefined' ? window.Moldura : undefined;
if (m) {
  m.ao('alt', (alt) => {
    estado = { ...estado, alt };
    avisar();
  });
  m.ao('tela', (tela, _anterior, como) => {
    estado = { ...estado, tela, cena: como.inicio ? como.cena : null };
    avisar();
    // a troca de tela anima só o corpo (o `surgir` da página), e só no aparelho clicado
    if (!como.silencioso) requestAnimationFrame(() => m.animar(document.querySelector('[data-corpo]'), 'm-surgir'));
    if (!como.inicio) scrollTo(0, 0);
  });
}

const assinar = (f: () => void) => {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
};

/** A tela atual (`producoes`, `card/c2`…), a cena do começo e a alternativa da barra da moldura. */
export function useMoldura(): Estado {
  return useSyncExternalStore(assinar, () => estado);
}

/** Troca de tela, como o app troca de endereço. */
export const ir = (tela: string) => (m ? m.ir(tela) : undefined);
