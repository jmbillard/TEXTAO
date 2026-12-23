import type { ReactNode } from 'react';
import './tituloDaPagina.css';

/* O título da página (#634): o `h1` da tela, com o mesmo tamanho e o mesmo lugar em todas (42 px; 34 px até 900 px). Um
   por tela: o logo do topo não é título. Quem chama cuida só do que vem embaixo; `aoLado` põe na linha do título o que o
   acompanha (a data no Hoje), e `className` é para o que o título tem a mais (o pôster e o lápis na página da
   campanha, o `prod-titulo-leitor` das Produções da arte). */
export function TituloDaPagina({ className, aoLado, children }: { className?: string; aoLado?: ReactNode; children: ReactNode }) {
  return (
    <h1 className={['titulo-da-pagina', aoLado && 'com-ao-lado', className].filter(Boolean).join(' ')}>
      {children}
      {aoLado && <> {aoLado}</>}
    </h1>
  );
}
