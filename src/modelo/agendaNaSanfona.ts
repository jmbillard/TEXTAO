/* A Agenda da fila na sanfona da semana (#379): a mesma peça da Pauta (#378, `SanfonaDaSemana`), com o dia da Agenda.
   As regras puras do dia: quanto o dia aberto ocupa, a Conta de cada dia, o que o dia fechado mostra (até 3 minicards
   e o "+N") e o designer no minicard. Só sintaxe que o Node apaga. */

/** Quantas partes o dia aberto da Agenda ocupa na sanfona (os fechados, uma cada): 3,4, o protótipo da rodada 7. */
export const PESO_DO_DIA_ABERTO_NA_AGENDA = 3.4;

/** Quantos minicards o dia fechado mostra (com a coluna larga o bastante); o resto vira o "+N". */
export const MINICARDS_NO_FECHADO = 3;

/** O dia fechado: os primeiros minicards e quantos ficam no "+N". */
export function minicardsDoFechado<T>(cards: readonly T[], max = MINICARDS_NO_FECHADO): { mostrados: T[]; mais: number } {
  return { mostrados: cards.slice(0, max), mais: Math.max(0, cards.length - max) };
}

/** O designer no minicard: o primeiro designer do card (o avatar com as iniciais e o primeiro nome) e todos, para o
    título. Sem designer, nada (o card não mostra nada no lugar do avatar). */
export function designerDoMinicard(designers: readonly string[] | undefined): { nome: string; primeiro: string; todos: string } | null {
  const nomes = (designers ?? []).map((d) => d.trim()).filter(Boolean);
  if (!nomes.length) return null;
  return { nome: nomes[0], primeiro: nomes[0].split(/\s+/)[0], todos: nomes.join(', ') };
}

/** A Conta do dia: quantos cards ele tem, e o que ela conta para o leitor de tela. */
export const contaDoDiaDaAgenda = (n: number): { n: number; rotulo: string } => ({ n, rotulo: `${n} ${n === 1 ? 'card' : 'cards'}` });
