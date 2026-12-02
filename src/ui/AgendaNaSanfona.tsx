import type { ReactNode } from 'react';
import { designerDoMinicard } from '../modelo/agendaNaSanfona';
import { textoDoDiaVazio } from '../modelo/sanfona';
import type { CardDaSemana } from './fila';
import { RetratoDaPauta } from './pecasDaPauta';
import { Vazio } from './pecas';
import { Vagas } from './vagas';
import './agendaNaSanfona.css';

/* O dia da Agenda da fila na sanfona da semana (#379, a mesma peça da Pauta, `SanfonaDaSemana`; #413, na forma
   empilhada: os dias um embaixo do outro, cada um na largura toda, abrindo e fechando no lugar). O dia aberto: os
   minicards numa grade de colunas de no mínimo 230 px (no celular, uma ou duas); o minicard é sempre de uma linha: a
   claquete (com reticências e o grifo da prioridade), o designer e a bolinha da etapa. Fechado, o dia é só a linha com
   o nome e a Conta (da sanfona). O "Designers do dia" não entra na Agenda: o designer fica no minicard. */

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

/** Quem desenha o card da Agenda: o `CardNoTrello`. */
export type CardDaAgenda = (c: CardDaSemana) => ReactNode;

/** O dia aberto: a grade dos minicards; o dia vazio diz "nada ainda", menos o que passou, em branco. */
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
