import { useEffect, useId, useSyncExternalStore, type ReactNode } from 'react';
import { artesRecolhidas, assinarPreferencias, lembrarArtesRecolhidas } from '../dados/armazenamento';
import { Icone } from './icones';
import { ATALHO_DAS_ARTES } from './util';

/* A lista das artes ao lado do texto, que recolhe (a da folha de escrita e a da revisão, a mesma peça com o mesmo
   propósito). O cabeçalho "N artes" recolhe e abre; recolhida, sobra a pílula com o número, e a folha ganha o espaço. A
   escolha é uma só para as duas telas, lembrada por pessoa nas preferências (`artes.recolhida`). Ctrl+Alt+A também
   recolhe e abre. O corpo dobra como a dobra do "Para revisar" do celular (as linhas da grade de 1fr a 0fr). */

/** A escolha da pessoa, que muda nas duas telas ao mesmo tempo. */
export const useArtesRecolhidas = () => useSyncExternalStore(assinarPreferencias, artesRecolhidas, artesRecolhidas);

const ehAtalhoDasArtes = (e: KeyboardEvent) => (e.ctrlKey || e.metaKey) && e.altKey && !e.shiftKey && e.code === 'KeyA';

interface Props {
  /** o número da pílula e do cabeçalho */
  n: number;
  /** o que vem ao lado do número no cabeçalho aberto ("vão para a arte", "+2 fora"); some na pílula */
  extra?: ReactNode;
  /** o que fica em cima, dentro do cartão, e não recolhe (o "Para revisar" da revisão); com ele, não vira pílula */
  antes?: ReactNode;
  className?: string;
  rotulo?: string;
  inert?: boolean;
  children: ReactNode;
}

export function ArtesQueRecolhem({ n, extra, antes, className = '', rotulo = 'As artes do roteiro', inert, children }: Props) {
  const recolhida = useArtesRecolhidas();
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!ehAtalhoDasArtes(e)) return;
      e.preventDefault();
      void lembrarArtesRecolhidas(!artesRecolhidas());
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  return (
    <CartaoQueRecolhe n={n} palavras={['arte', 'artes']} extra={extra} antes={antes} className={className} rotulo={rotulo} inert={inert} recolhida={recolhida} alternar={() => void lembrarArtesRecolhidas(!recolhida)} atalho={{ teclas: 'Control+Alt+A', nome: ATALHO_DAS_ARTES, oque: 'a lista das artes' }}>
      {children}
    </CartaoQueRecolhe>
  );
}

/**
 * O cartão que recolhe, a mesma peça da lista das artes (#228: as outras seções da lateral do roteiro aberto, os
 * caminhos e os blocos de decupagem): o cabeçalho "N palavras" recolhe e abre, o corpo dobra e, sem nada em cima, o
 * cartão vira a pílula com o número. Quem usa guarda o estado (a lista das artes, nas preferências).
 * @param palavras o singular e o plural do que o número conta
 * @param atalho a tecla que também recolhe (só a das artes tem), para o título e o leitor de tela
 */
export function CartaoQueRecolhe({ n, palavras, extra, antes, className = '', rotulo, inert, recolhida, alternar, atalho, children }: Omit<Props, 'rotulo'> & { rotulo: string; palavras: [string, string]; recolhida: boolean; alternar: () => void; atalho?: { teclas: string; nome: string; oque: string } }) {
  const id = useId();
  const palavra = n === 1 ? palavras[0] : palavras[1];
  return (
    <section
      className={`cartao artes-que-recolhem ${className}${antes ? ' com-antes' : ''}`}
      data-recolhida={recolhida || undefined}
      aria-label={rotulo}
      inert={inert || undefined}
    >
      {antes}
      <button
        type="button"
        className="cab-artes cab-que-recolhe"
        aria-expanded={!recolhida}
        aria-controls={id}
        aria-keyshortcuts={atalho?.teclas}
        title={`${recolhida ? 'Mostrar' : 'Recolher'} ${atalho ? `${atalho.oque} (${atalho.nome})` : rotulo.toLowerCase()}`}
        onClick={alternar}
      >
        <b>
          <i>{n}</i> {palavra}
        </b>
        {extra && <span className="cab-extra">{extra}</span>}
        <span className="chev" aria-hidden="true">
          <Icone nome="baixo" tam={16} traco={2.2} />
        </span>
      </button>
      <Dobra id={id} dobrada={recolhida}>
        {children}
      </Dobra>
    </section>
  );
}

/**
 * A dobra do cartão que recolhe, sozinha: o corpo que dobra (as linhas da grade de 1fr a 0fr, a dobra do "Para revisar"
 * do celular) e esmaece, e dobrado fica fora do foco. O mesmo abrir e fechar do `CartaoQueRecolhe`, para o que recolhe
 * sem ser o cartão: os grupos das Produções e o "+ N entregues" (#223). Com o movimento reduzido, muda na hora.
 */
export function Dobra({ dobrada, id, className = '', children }: { dobrada: boolean; id?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`artes-dobra${className ? ` ${className}` : ''}`} id={id} data-dobrada={dobrada || undefined} inert={dobrada || undefined}>
      <div>{children}</div>
    </div>
  );
}
