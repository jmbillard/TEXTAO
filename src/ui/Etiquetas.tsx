import { useCallback, useEffect, useState } from 'react';
import { armazenamento, lerEscolhasDaArte } from '../dados/armazenamento';
import { etiquetaComparavel, type EtiquetaNoCard } from '../modelo/etiquetas';
import { Icone } from './icones';
import { Vagas } from './vagas';
import './etiquetaDaCampanha.css';
import './etiquetas.css';

/* As etiquetas do card (#237): a pílula do "Aguardando material" das Produções (`prod-marcador`), com a cor no fundo
   levemente tingido (um dos seis tons da paleta do app; nada de faixa na borda). A automática leva o raio, o mesmo
   sinal da automação na linha do tempo (#403, #474), e não se tira à mão. A mesma peça na lista das Produções, no cabeçalho do card aberto e na
   Configuração. */

export interface EtiquetaComTom extends EtiquetaNoCard {
  tom?: number | null;
}

/** Uma etiqueta: a pílula no tom; a automática com o sinal. Com `soCor` (#520, o topo do card das Produções), a pílula
    alongada só com a cor, o nome no title. */
export function EtiquetaDoCard({ e, soCor = false }: { e: EtiquetaComTom; soCor?: boolean }) {
  if (soCor) return <span className="etiqueta-do-card so-cor" data-tom={e.tom ?? undefined} title={e.nome} role="img" aria-label={e.nome} />;
  return (
    <span className={`prod-marcador etiqueta-do-card${e.automatica ? ' automatica' : ''}`} data-tom={e.tom ?? undefined} title={e.automatica ? `${e.nome}: automática, segue a regra (não se tira à mão)` : undefined}>
      {e.automatica && <Icone nome="raio" tam={11} traco={2} />}
      {e.nome}
    </span>
  );
}

/** O tom de cada etiqueta da arte (a escolha da Configuração), para a pílula só de cor do card leve: o mesmo nas
    Produções e no Hoje. Desligado (a visão da edição), nenhum tom. */
export function useTomDasEtiquetas(ligado = true) {
  const [tons, setTons] = useState<readonly { nome: string; tom: number | null }[]>([]);
  useEffect(() => {
    if (!ligado || armazenamento.tipo !== 'servidor') return;
    let vivo = true;
    lerEscolhasDaArte().then(
      (l) => vivo && setTons(l),
      () => {},
    );
    return () => {
      vivo = false;
    };
  }, [ligado]);
  return useCallback((nome: string) => tons.find((e) => etiquetaComparavel(e.nome) === etiquetaComparavel(nome))?.tom ?? null, [tons]);
}

/** As etiquetas de um card, entrando e saindo nas vagas (de lado). */
export function EtiquetasDoCard({ lista, className = '' }: { lista: readonly EtiquetaComTom[]; className?: string }) {
  if (!lista.length) return null;
  return (
    <span className={`etiquetas-do-card ${className}`.trim()}>
      <Vagas eixo="x" itens={[...lista]} chave={(e) => `${e.automatica ? 'a' : 'm'}|${e.nome}`}>
        {(e) => <EtiquetaDoCard e={e} />}
      </Vagas>
    </span>
  );
}
