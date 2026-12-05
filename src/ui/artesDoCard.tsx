import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { artesDosCards } from '../dados/artesDoCardNoServidor';
import { pode as temAPermissao, type ArteDoCard, type ArteEmDuvida, type ProducaoAberta } from '../dados/armazenamento';
import { quemPodeNasArtes, type ArtesDoCard, type DesfazerDasArtes, type Resultado } from '../dados/artesDoCard';
import { semOPrefixo } from '../modelo/alteracoes';
import { SO_NO_CARD } from './ArteDaProducao';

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
  /** a arte que esta tela renomeou (ou devolveu o nome) e que está no texto do roteiro: o riscado da revisão (#371) */
  renomeou?: (antes: string, depois: string) => void;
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
          <b>{d.antes}</b> virou <b>{d.depois}</b>
          {d.soNoCard && <> · {SO_NO_CARD}</>}
        </>
      );
    case 'apontou':
      return (
        <>
          <b>{d.arte}</b> virou <b>{d.duvida.texto}</b>
        </>
      );
    case 'alteracao':
      return (
        <>
          {d.feita ? 'Pronta' : 'Voltou a fazer'}: <b>{semOPrefixo(d.nome)}</b>
        </>
      );
  }
}

export function useArtesDoCard(producao: string, { lida, card, voce, avisar, aoResponder, renomeou }: Opcoes) {
  const nucleo = useMemo(() => artesDosCards.de(producao), [producao]);
  useEffect(() => artesDosCards.usar(producao), [producao]);
  const estado = useSyncExternalStore(nucleo.ouvir, nucleo.ler);
  const responder = useRef(aoResponder);
  responder.current = aoResponder;
  useEffect(() => nucleo.aoResponder((r) => responder.current?.(r)), [nucleo]);
  const aviso = useRef(avisar);
  aviso.current = avisar;
  const riscar = useRef(renomeou);
  riscar.current = renomeou;
  const pode = quemPodeNasArtes({ podeAtribuir: temAPermissao('producoes', card?.praca), voce, designers: card?.designers });

  return useMemo(() => {
    const comAviso =
      <A extends unknown[]>(f: (...a: A) => Promise<Resultado>) =>
      (...a: A): Promise<boolean> => {
        aviso.current('');
        return f(...a).then((r) => {
          if (r.aviso) aviso.current(r.aviso);
          if (r.renomeou && !r.renomeou.soNoCard) riscar.current?.(r.renomeou.antes, r.renomeou.depois);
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
      marcarAlteracao: comAviso(nucleo.marcarAlteracao),
      apagar: comAviso(nucleo.apagar),
      renomear: comAviso(nucleo.renomear),
      apontar: comAviso(nucleo.apontar),
      incluir: comAviso(nucleo.incluir),
      incluirAlteracao: comAviso(nucleo.incluirAlteracao),
      subirFogo: comAviso(nucleo.subirFogo),
      desfazer: comAviso(nucleo.desfazer),
      esquecerDesfazer: nucleo.esquecerDesfazer,
      receber: nucleo.receber,
      entrar: nucleo.entrar,
      leitura: nucleo.leitura,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nucleo, estado, lida, pode.mexer, pode.mudar]);
}
