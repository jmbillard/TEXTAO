import type { ReactNode } from 'react';
import './tituloDaPagina.css';

/* O título da página (#634): o `h1` da tela, com o mesmo tamanho e o mesmo lugar em todas (42 px; 34 px até 900 px). Um
   por tela: o logo do topo não é título. Quem chama cuida só do que vem ao lado e embaixo; `className` é para o que o
   título tem a mais (o pôster e o lápis na página da campanha). */
export function TituloDaPagina({ className, children }: { className?: string; children: ReactNode }) {
  return <h1 className={className ? `titulo-da-pagina ${className}` : 'titulo-da-pagina'}>{children}</h1>;
}
