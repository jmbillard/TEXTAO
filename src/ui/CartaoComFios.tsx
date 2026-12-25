import type { ReactNode } from 'react';
import { Conta } from './pecas';
import './cartaoComFios.css';

/**
 * O cartão com fios: a cabeça (o título na serifa, a `Conta` ao lado e, na ponta, a ação) e, embaixo, os `li` de ponta a
 * ponta, separados por um fio reto. Os turnos do Montar a pauta, os grupos da conferência e os turnos do dia publicado.
 * @param rotulo o que a conta conta, para o leitor de tela ("3 claquetes")
 * @param solta e `recebe`: o cartão que recebe o que se arrasta, com o fundo tingido
 * @param nivel o nível do título, quando o cartão mora dentro de uma seção com título (as equipes da Pauta)
 * @param lista a classe da lista, quando ela não é uma coluna só
 */
export function CartaoComFios({ titulo, n, rotulo = '', acao, nivel: Titulo = 'h2', className = '', lista = '', solta, recebe, children }: { titulo: string; n?: number; rotulo?: string; acao?: ReactNode; nivel?: 'h2' | 'h4'; className?: string; lista?: string; solta?: string; recebe?: 'indo' | 'sobre'; children?: ReactNode }) {
  return (
    <section className={`cartao-com-fios ${className}`.trim()} aria-label={titulo} data-solta={solta} data-recebe={recebe}>
      <header className="cartao-com-fios-cabeca">
        <Titulo>{titulo}</Titulo>
        {n !== undefined && <Conta n={n} rotulo={rotulo} />}
        {acao && <span className="cartao-com-fios-acao">{acao}</span>}
      </header>
      {children && <ul className={lista || undefined}>{children}</ul>}
    </section>
  );
}
