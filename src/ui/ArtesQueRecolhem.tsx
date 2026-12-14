import { useEffect, useId, useSyncExternalStore, type ReactNode } from 'react';
import { artesRecolhidas, assinarPreferencias, lembrarArtesRecolhidas } from '../dados/armazenamento';
import { Icone, type NomeIcone } from './icones';
import { TituloDaAgenda } from './topoDaAgenda';
import { Conta } from './pecas';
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
  /** a lateral do roteiro (#343): na largura da coluna, com a cabeça dos blocos do Hoje (`CartaoQueRecolhe`) */
  bloco?: boolean;
  children: ReactNode;
}

export function ArtesQueRecolhem({ n, extra, antes, className = '', rotulo = 'As artes do roteiro', inert, bloco, children }: Props) {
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
    <CartaoQueRecolhe n={n} palavras={['arte', 'artes']} extra={extra} antes={antes} className={className} rotulo={rotulo} inert={inert} bloco={bloco} recolhida={recolhida} alternar={() => void lembrarArtesRecolhidas(!recolhida)} atalho={{ teclas: 'Control+Alt+A', nome: ATALHO_DAS_ARTES, oque: 'a lista das artes' }}>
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
export function CartaoQueRecolhe({ n, palavras, extra, antes, className = '', rotulo, inert, recolhida, alternar, atalho, bloco = false, children }: Omit<Props, 'rotulo'> & { rotulo: string; palavras: [string, string]; recolhida: boolean; alternar: () => void; atalho?: { teclas: string; nome: string; oque: string }; /** #343: o cartão na largura da coluna, aberto e recolhido, com a cabeça dos blocos do Hoje (`CabecaQueRecolhe`), sem virar pílula: a lateral do roteiro, onde encolher não poupa espaço */ bloco?: boolean }) {
  const id = useId();
  const palavra = n === 1 ? palavras[0] : palavras[1];
  if (bloco)
    return (
      <section className={`cartao artes-que-recolhem bloco-que-recolhe ${className}${antes ? ' com-antes' : ''}`} data-recolhida={recolhida || undefined} aria-label={rotulo} inert={inert || undefined}>
        {antes && <div className="antes-do-bloco">{antes}</div>}
        <CabecaQueRecolhe id={`${id}-titulo`} corpo={`${id}-corpo`} titulo={rotulo} n={n} rotuloDaConta={`${n} ${palavra}`} extra={extra} recolhido={recolhida} alternar={alternar} atalho={atalho} />
        <Dobra id={`${id}-corpo`} dobrada={recolhida}>
          {children}
        </Dobra>
      </section>
    );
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
        title={atalho ? `${recolhida ? 'Mostrar' : 'Recolher'} ${atalho.oque} (${atalho.nome})` : undefined}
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
 * A cabeça que recolhe (#333, #343): a dos blocos do Hoje (o `BlocoDoHoje` com `recolhe`) e a do cartão da lateral do
 * roteiro (o `CartaoQueRecolhe` com `bloco`), a mesma peça: a seta (o teclado, com o `aria-expanded`), o título
 * na serifa, o que ele é (`sub`), a `Conta` e, na ponta, o `extra`; a cabeça toda (o mouse) recolhe e abre.
 * @param id o do título (o `aria-labelledby` do bloco)
 * @param corpo o id do corpo que dobra (o `aria-controls` da seta)
 * @param seta onde fica a seta: `antes` do título (o padrão) ou `na-ponta` da linha (o cartão do grupo: o título começa
 * na mesma linha vertical dos itens)
 */
export function CabecaQueRecolhe({ id, corpo, titulo, icone, sub, n, rotuloDaConta, extra, seta = 'antes', recolhido, alternar, atalho }: { id: string; corpo: string; titulo: string; icone?: NomeIcone; sub?: string; n?: number; rotuloDaConta?: string; extra?: ReactNode; seta?: 'antes' | 'na-ponta'; recolhido: boolean; alternar: () => void; atalho?: { teclas: string; nome: string; oque: string } }) {
  const acao = `${recolhido ? 'Mostrar' : 'Recolher'} ${atalho ? `${atalho.oque} (${atalho.nome})` : titulo}`;
  const botao = (
    <button
      type="button"
      className="prod-grupo-chev"
      aria-expanded={!recolhido}
      aria-controls={corpo}
      aria-label={acao}
      aria-keyshortcuts={atalho?.teclas}
      onClick={(e) => {
        e.stopPropagation();
        alternar();
      }}
    >
      <Icone nome="baixo" tam={16} traco={2.2} />
    </button>
  );
  return (
    <header className="hoje-bloco-cabeca recolhe" data-recolhido={recolhido || undefined} data-seta={seta} onClick={alternar}>
      {seta === 'antes' && botao}
      {icone ? (
        <TituloDaAgenda id={id} icone={icone}>
          {titulo}
        </TituloDaAgenda>
      ) : (
        <h2 id={id}>{titulo}</h2>
      )}
      {sub && <span className="hoje-bloco-sub">{sub}</span>}
      {n !== undefined && <Conta n={n} rotulo={rotuloDaConta ?? `${n}`} />}
      {extra && <span className="cabeca-extra">{extra}</span>}
      {seta === 'na-ponta' && botao}
    </header>
  );
}

/**
 * A dobra do cartão que recolhe, sozinha: o corpo que dobra (as linhas da grade de 1fr a 0fr, a dobra do "Para revisar"
 * do celular) e esmaece, e dobrado fica fora do foco. O mesmo abrir e fechar do `CartaoQueRecolhe`, para o que recolhe
 * sem ser o cartão: os grupos das Produções e o "+ N entregues" (#223). Com o movimento reduzido, muda na hora.
 */
/**
 * O "mais" que abre no lugar (#223, #420): o botão discreto com a seta (o `aria-expanded`) e o rótulo ("+ 3 entregues",
 * "ver todas as exibições") em cima da `Dobra` com o que estava recolhido. A mesma peça nos entregues dos grupos das
 * Produções e no histórico das exibições da ficha do filme. Quem usa diz se está aberto e o que o clique faz (o "ver
 * todas" lê antes de abrir).
 */
export function MaisQueAbre({ rotulo, aberto, alternar, className = '', ocupado = false, children }: { rotulo: ReactNode; aberto: boolean; alternar: () => void; className?: string; ocupado?: boolean; children: ReactNode }) {
  return (
    <div className={className}>
      <button type="button" className="prod-mais" aria-expanded={aberto} aria-busy={ocupado || undefined} onClick={alternar}>
        <Icone nome="baixo" tam={14} traco={2.2} />
        {rotulo}
      </button>
      <Dobra dobrada={!aberto}>{children}</Dobra>
    </div>
  );
}

export function Dobra({ dobrada, id, className = '', children }: { dobrada: boolean; id?: string; className?: string; children: ReactNode }) {
  return (
    <div className={`artes-dobra${className ? ` ${className}` : ''}`} id={id} data-dobrada={dobrada || undefined} inert={dobrada || undefined}>
      <div>{children}</div>
    </div>
  );
}
