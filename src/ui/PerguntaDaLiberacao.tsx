import type { Ref } from 'react';
import { letraEVersaoDoRoteiro, letraEVersaoNaTela, proximaLetraEVersao } from '../modelo/letraEVersao';
import type { Meta } from '../modelo/tipos';
import { plural } from './util';

/* A pergunta da liberação e o aviso da substituição, à parte da comparação: a Fila usa as duas sem abrir o Comparar. */

/** O aviso depois de "Substituir a anterior", na comparação e no aviso da ficha (no celular). */
export const avisoDaSubstituicao = ({ herdadas, cardHerdado }: { herdadas: number; cardHerdado: boolean }) =>
  `Versão anterior substituída.${herdadas ? ` ${plural(herdadas, 'tipo de arte foi mantido', 'tipos de arte foram mantidos')}.` : ''}${cardHerdado ? ' O card no Trello continua o da versão anterior.' : ''}`;

/**
 * A pergunta de "Substituir a anterior" (#166), no aviso da ficha (no celular) e na comparação: "Essa chamada já foi
 * liberada para exibição?". Sim, a chamada vira a letra seguinte, de volta ao início; não, ganha a versão seguinte na mesma
 * letra. A dica de cada botão diz em que letra e versão a nova fica. A resposta se corrige depois, no detalhe do card.
 * O segundo clique de um clique duplo e o Enter repetido não respondem: quem pergunta acabou de nascer sob o gesto.
 * @param grupo quem chama leva o foco ao grupo (que tem o nome da pergunta), nunca a uma resposta
 * @param anterior a meta da versão anterior (dá a letra e a versão de onde a nova parte)
 */
export function PerguntaDaLiberacao({ anterior, responder, cancelar, ocupado = false, grupo }: { anterior: Pick<Meta, 'letra' | 'versao' | 'v2De'>; responder: (liberada: boolean) => void; cancelar: () => void; ocupado?: boolean; grupo?: Ref<HTMLSpanElement> }) {
  const de = letraEVersaoDoRoteiro(anterior);
  return (
    <span
      ref={grupo}
      tabIndex={grupo ? -1 : undefined}
      className="pergunta-liberacao"
      role="group"
      aria-label="Essa chamada já foi liberada para exibição?"
      onKeyDown={(e) => e.key === 'Enter' && e.repeat && e.preventDefault()}
    >
      <span className="pergunta-liberacao-texto">Essa chamada já foi liberada para exibição?</span>
      <button type="button" className="botao" disabled={ocupado} title={`A nova fica ${letraEVersaoNaTela(proximaLetraEVersao(de, false))}: um ajuste antes de liberar`} onClick={(e) => e.detail > 1 || responder(false)}>
        Não
      </button>
      <button type="button" className="botao" disabled={ocupado} title={`A nova vira a letra ${proximaLetraEVersao(de, true).letra}, de volta ao início: um ajuste depois de liberada`} onClick={(e) => e.detail > 1 || responder(true)}>
        Sim
      </button>
      <button type="button" className="botao-texto" disabled={ocupado} onClick={cancelar}>
        Cancelar
      </button>
    </span>
  );
}
