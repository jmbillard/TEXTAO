import type { ReactNode } from 'react';
import { designerDoMinicard, minicardsDoFechado } from '../modelo/agendaNaSanfona';
import { textoDoDiaVazio } from '../modelo/sanfona';
import type { CardDaSemana } from './fila';
import { RetratoDaPauta } from './pecasDaPauta';
import { BolinhaDeEstado, Vazio } from './pecas';
import { Vagas } from './vagas';
import './agendaNaSanfona.css';

/* O dia da Agenda da fila na sanfona da semana (#379, a mesma peça da Pauta, `SanfonaDaSemana`; o protótipo aprovado
   da rodada 7 do #353, alternativa A):
   - aberto: os minicards numa grade de colunas de no mínimo 230 px (no celular, um por linha); o minicard é sempre de
     uma linha: a claquete (com reticências e o grifo da prioridade), o designer e a bolinha da etapa;
   - fechado: as bolinhas da etapa de cada card; com a coluna de 128 px ou mais, até 3 minicards (só de ver) e o "+N".
   O "Designers do dia" não entra na Agenda: o designer fica no minicard. */

/** O designer no minicard: o retrato da Pauta (18 px) com as iniciais e, no card de 280 px ou mais, o primeiro nome. */
export function DesignerNoMinicard({ designers }: { designers: readonly string[] | undefined }) {
  const d = designerDoMinicard(designers);
  if (!d) return null;
  return (
    <span className="minicard-designer" title={`Designer: ${d.todos}`}>
      <RetratoDaPauta nome={d.nome} />
      <b className="minicard-designer-nome">{d.primeiro}</b>
    </span>
  );
}

/** Quem desenha o card da Agenda: o `CardNoTrello` (o do dia aberto, ou o minicard só de ver do fechado). */
export type CardDaAgenda = (c: CardDaSemana, o?: { inerte?: boolean }) => ReactNode;

/** O dia aberto (e o espiado): a grade dos minicards; o dia vazio diz "nada ainda", menos o que passou, em branco. */
export function DiaAbertoDaAgenda({ dia, hoje, cards, card, deslizam, chave }: { dia: string; hoje: string; cards: readonly CardDaSemana[]; card: CardDaAgenda; deslizam: ReadonlySet<string>; chave: string }) {
  const vazio = textoDoDiaVazio(dia, hoje, 'nada ainda');
  return (
    <ul className="agenda-dia-aberto" data-grade="">
      <Vagas key={chave} como="li" itens={[...cards]} chave={(c) => c.r.id} deslizam={deslizam}>
        {(c) => card(c)}
      </Vagas>
      {!cards.length && vazio && (
        <Vazio pequeno como="li" className="sanfona-vazio entra-suave">
          {vazio}
        </Vazio>
      )}
    </ul>
  );
}

/** O dia fechado com cards: as bolinhas da etapa; com a coluna larga, até 3 minicards e o "+N" no lugar delas. */
export function DiaFechadoDaAgenda({ cards, card }: { cards: readonly CardDaSemana[]; card: CardDaAgenda }) {
  // o dia sem nada a contar é da sanfona (o vazio só em hoje e nos dias que vêm)
  if (!cards.length) return null;
  const { mostrados, mais } = minicardsDoFechado(cards);
  return (
    <div className="agenda-fechado">
      <span className="agenda-fechado-bolinhas" aria-hidden="true">
        {cards.map((c) => (
          <BolinhaDeEstado key={c.r.id} estado={c.etapa ?? 'sem-etapa'} />
        ))}
      </span>
      <div className="agenda-fechado-minis" aria-hidden="true">
        {mostrados.map((c) => (
          <div key={c.r.id}>{card(c, { inerte: true })}</div>
        ))}
        {mais > 0 && <span className="agenda-fechado-mais">+{mais}</span>}
      </div>
    </div>
  );
}
