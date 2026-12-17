import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { artesDosCards } from '../dados/artesDoCardNoServidor';
import { pode as temAPermissao, type ArteDoCard, type ArteEmDuvida, type ProducaoAberta } from '../dados/armazenamento';
import { quemPodeNasArtes, type ArtesDoCard, type DesfazerDasArtes, type Resultado } from '../dados/artesDoCard';
import { semOPrefixo } from '../modelo/alteracoes';
import { usarADoRoteiroNoTempo } from '../modelo/copiaDasArtes';
import type { ItemDoTempoComAcoes } from './LinhaDoTempoDoCard';

/* O hook fino das Artes do card (#479): a instância do card (a mesma em todas as telas), o estado dela para desenhar,
   quem pode mexer e mudar, e as mudanças, que mandam o aviso pronto para o lugar da recusa da tela. */

interface Opcoes {
  /** a Produção como a tela tem: as artes dela valem até o núcleo receber a primeira leitura */
  lida: Pick<ProducaoAberta, 'artesDoCard' | 'artesEmDuvida'> | null;
  /** a praça e os designers do card (quem pode) */
  card: { praca?: string; designers?: readonly string[] } | null;
  /** o nome de designer de quem usa (a ligação), ou null */
  voce: string | null;
  /** o aviso pronto da mudança ('' quando a mudança começa: o de antes sai) */
  avisar: (aviso: string) => void;
  /** a resposta do último pedido das artes: a Produção aberta de novo (null quando não é a do último) e o card da tela */
  aoResponder?: Parameters<ArtesDoCard['aoResponder']>[0];
}

/** O texto da caixinha do desfazer de uma mudança das artes. */
export function textoDoDesfazer(d: DesfazerDasArtes): ReactNode {
  switch (d.tipo) {
    case 'apagou':
      return (
        <>
          Apagou <b>{d.arte.nome}</b> · saiu do checklist
        </>
      );
    case 'renomeou':
      return (
        <>
          <b>{semOPrefixo(d.antes)}</b> virou <b>{semOPrefixo(d.depois)}</b>
        </>
      );
    case 'apontou':
      return (
        <>
          <b>{d.arte}</b> virou <b>{d.duvida.texto}</b>
        </>
      );
    case 'marcou':
      return (
        <>
          {d.feita ? 'Pronta' : 'Voltou a fazer'}: <b>{semOPrefixo(d.nome)}</b>
        </>
      );
  }
}

export function useArtesDoCard(producao: string, { lida, card, voce, avisar, aoResponder }: Opcoes) {
  const nucleo = useMemo(() => artesDosCards.de(producao), [producao]);
  useEffect(() => artesDosCards.usar(producao), [producao]);
  const estado = useSyncExternalStore(nucleo.ouvir, nucleo.ler);
  const responder = useRef(aoResponder);
  responder.current = aoResponder;
  useEffect(() => nucleo.aoResponder((r) => responder.current?.(r)), [nucleo]);
  const aviso = useRef(avisar);
  aviso.current = avisar;
  const pode = quemPodeNasArtes({ podeAtribuir: temAPermissao('producoes', card?.praca), voce, designers: card?.designers, edita: temAPermissao('editar') });

  return useMemo(() => {
    const comAviso =
      <A extends unknown[]>(f: (...a: A) => Promise<Resultado>) =>
      (...a: A): Promise<boolean> => {
        aviso.current('');
        return f(...a).then((r) => {
          if (r.aviso) aviso.current(r.aviso);
          return r.ok;
        });
      };
    return {
      /** as artes do card, com as alterações */
      artes: (estado.artes ?? lida?.artesDoCard ?? []) as readonly ArteDoCard[],
      emDuvida: (estado.emDuvida ?? lida?.artesEmDuvida ?? []) as readonly ArteEmDuvida[],
      apagada: estado.apagada,
      desfazivel: estado.desfazer,
      pode,
      marcar: comAviso(nucleo.marcar),
      marcarComDesfazer: comAviso(nucleo.marcarComDesfazer),
      apagar: comAviso(nucleo.apagar),
      renomear: comAviso(nucleo.renomear),
      usarADoRoteiro: comAviso(nucleo.usarADoRoteiro),
      apontar: comAviso(nucleo.apontar),
      incluir: comAviso(nucleo.incluir),
      incluirAlteracao: comAviso(nucleo.incluirAlteracao),
      subirFogo: comAviso(nucleo.subirFogo),
      subirIa: comAviso(nucleo.subirIa),
      designerDaArte: comAviso(nucleo.designerDaArte),
      desfazer: comAviso(nucleo.desfazer),
      esquecerDesfazer: nucleo.esquecerDesfazer,
      receber: nucleo.receber,
      entrar: nucleo.entrar,
      leitura: nucleo.leitura,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nucleo, estado, lida, pode.mexer, pode.mudar]);
}

/**
 * O "usar a do roteiro" (#487, ADR 0014, regra 3) na linha do tempo do card aberto e da revisão: o aviso "o roteiro mudou
 * esta arte para X" leva o botão de texto (o `botao-texto`, como o "ver" e o "restaurar" das versões, #345) enquanto a
 * arte ainda está mexida no card; um clique volta essa arte ao nome do roteiro, uma de cada vez, com o desfazer.
 * @param usar o "usar a do roteiro" das Artes do card; null para quem não mexe nas artes (o aviso fica, sem o botão)
 */
export function comUsarADoRoteiro(itens: readonly ItemDoTempoComAcoes[], artes: readonly ArteDoCard[], usar: ((nome: string) => void) | null): ItemDoTempoComAcoes[] {
  if (!usar) return [...itens];
  const nomes = usarADoRoteiroNoTempo(itens, artes);
  return itens.map((i, n) => {
    const nome = nomes[n];
    if (!nome || !i.doRoteiro) return i;
    return {
      ...i,
      acoes: (
        <button type="button" className="botao-texto usar-a-do-roteiro" aria-label={`Usar a do roteiro: ${nome} volta a ${i.doRoteiro.roteiro}`} onClick={() => usar(nome)}>
          usar a do roteiro
        </button>
      ),
    };
  });
}
