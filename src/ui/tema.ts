import { useSyncExternalStore } from 'react';

/* Tema claro ou escuro. "sistema" segue o computador; a escolha fica só neste navegador.
   O index.html aplica a mesma chave antes do app carregar, para a tela não piscar. */

export type Tema = 'sistema' | 'claro' | 'escuro';
const CHAVE = 'promeiro.tema';

export function temaSalvo(): Tema {
  try {
    const t = localStorage.getItem(CHAVE);
    return t === 'claro' || t === 'escuro' ? t : 'sistema';
  } catch {
    return 'sistema';
  }
}

// o tema escolhido nesta aba (sem o armazenamento do navegador, vale até recarregar), e quem acompanha a troca
let atual: Tema | null = null;
const agora = () => (atual ??= temaSalvo());
const quemOuve = new Set<() => void>();
function assinarTema(f: () => void) {
  quemOuve.add(f);
  return () => void quemOuve.delete(f);
}

/** O tema de agora, que acompanha a escolha feita em qualquer lugar (o menu do perfil e as Preferências abertos juntos). */
export function useTema(): Tema {
  return useSyncExternalStore(assinarTema, agora, agora);
}

/** No papel, as cores são sempre as do claro: o escuro imprimia o texto em cinza. A escolha volta depois da impressão. */
export function ligarPapelNoClaro() {
  const raiz = document.documentElement;
  let antes: string | null = null;
  window.addEventListener('beforeprint', () => {
    antes = raiz.getAttribute('data-theme');
    raiz.setAttribute('data-theme', 'light');
  });
  window.addEventListener('afterprint', () => (antes === null ? raiz.removeAttribute('data-theme') : raiz.setAttribute('data-theme', antes)));
}

export function aplicarTema(tema: Tema) {
  const raiz = document.documentElement;
  if (tema === 'sistema') raiz.removeAttribute('data-theme');
  else raiz.setAttribute('data-theme', tema === 'escuro' ? 'dark' : 'light');
  try {
    if (tema === 'sistema') localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, tema);
  } catch {
    /* sem armazenamento: vale só até recarregar */
  }
  atual = tema;
  quemOuve.forEach((f) => f());
}
