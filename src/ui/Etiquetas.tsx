import type { EtiquetaNoCard } from '../modelo/etiquetas';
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

/** Uma etiqueta: a pílula no tom; a automática com o sinal. */
export function EtiquetaDoCard({ e }: { e: EtiquetaComTom }) {
  return (
    <span className={`prod-marcador etiqueta-do-card${e.automatica ? ' automatica' : ''}`} data-tom={e.tom ?? undefined} title={e.automatica ? `${e.nome}: automática, segue a regra (não se tira à mão)` : undefined}>
      {e.automatica && <Icone nome="raio" tam={11} traco={2} />}
      {e.nome}
    </span>
  );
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
