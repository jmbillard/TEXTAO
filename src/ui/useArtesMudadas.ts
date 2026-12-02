import { useCallback, useEffect, useRef, useState } from 'react';
import { verArtesMudadas, type ArteMudada } from '../dados/armazenamento';
import { ouvirProducoes } from '../dados/eventos';
import { chaveDeArte } from '../modelo/diferencas';

/**
 * As artes que mudaram no Trello ou no card e reescreveram o roteiro (#340), para a revisão mostrar a marca: abrir o
 * roteiro as recebe (e tira a marca do card, da lista e do Hoje: quem abriu fica na linha do tempo); a que chega com a
 * revisão aberta (o aviso das Produções) entra também. A revisão guarda as que viu até sair do roteiro.
 */
/** As que esta página já viu, por roteiro: ver tira a marca no servidor, então a resposta não se perde quando a tela
    monta de novo (o modo estrito do React, voltar ao mesmo roteiro). */
const vistasNestaPagina = new Map<string, ArteMudada[]>();

/**
 * A arte renomeada na lista da própria revisão (#371), junto das que a página já viu: renomear de novo guarda o nome de
 * antes do primeiro (o riscado diz o que o texto dizia); voltar ao nome de antes (o desfazer) tira a arte.
 */
export function juntarMudada(lista: readonly ArteMudada[], m: ArteMudada): ArteMudada[] {
  const k = chaveDeArte;
  const antiga = lista.find((a) => k(a.arte) === k(m.antes));
  const resto = lista.filter((a) => a !== antiga && k(a.arte) !== k(m.arte));
  const antes = antiga?.antes ?? m.antes;
  return k(antes) === k(m.arte) ? resto : [...resto, { ...m, antes }];
}

/** As artes que mudaram e a anotação da renomeada na lista da própria revisão (#371, só nesta página). */
export function useArtesMudadas(roteiro: string, ligado: boolean): { mudadas: ArteMudada[]; anotar: (m: ArteMudada) => void } {
  const [mudadas, setMudadas] = useState<ArteMudada[]>(() => vistasNestaPagina.get(roteiro) ?? []);
  const deAgora = useRef(roteiro);
  deAgora.current = roteiro;
  useEffect(() => {
    if (!ligado || !roteiro) return;
    setMudadas(vistasNestaPagina.get(roteiro) ?? []);
    const ver = () =>
      void verArtesMudadas(roteiro).then(
        (novas) => {
          if (!novas.length) return;
          const antes = vistasNestaPagina.get(roteiro) ?? [];
          const todas = [...antes.filter((a) => !novas.some((n) => chaveDeArte(n.antes) === chaveDeArte(a.arte) || chaveDeArte(n.arte) === chaveDeArte(a.arte))), ...novas];
          vistasNestaPagina.set(roteiro, todas);
          // mesmo com o efeito já desfeito (o modo estrito monta duas vezes a mesma tela): a resposta vale para ela
          if (deAgora.current === roteiro) setMudadas(todas);
        },
        () => {},
      );
    ver();
    const parar = ouvirProducoes(ver);
    return () => {
      parar();
    };
  }, [roteiro, ligado]);
  const anotar = useCallback(
    (m: ArteMudada) => {
      const todas = juntarMudada(vistasNestaPagina.get(roteiro) ?? [], m);
      vistasNestaPagina.set(roteiro, todas);
      setMudadas(todas);
    },
    [roteiro],
  );
  return { mudadas, anotar };
}
