/* As mudanças feitas na hora que a releitura não desfaz (#411). A tela muda o card na hora (o Produzir, o Entregar, as
   setas, o "+", o desfazer) e relê tudo quando o servidor avisa que algo mudou, a cada minuto e quando a aba volta.
   A leitura é uma foto do banco: a que começou antes de uma mudança, ou que leu o banco antes de a mudança chegar lá,
   traz o card como era. Posta inteira, ela fazia o card piscar de volta à coluna velha (montando de novo e perdendo o
   foco das setas) até a resposta da mudança chegar.

   Cada mudança e cada leitura ganham a vez delas, em ordem. Quando a leitura chega, vão por cima dela os cards mudados
   depois de ela começar (na hora ou já com a resposta do servidor) e os que ainda estão a caminho do servidor; os
   outros já estão na foto e saem da lista. A leitura mais velha que chega depois de uma mais nova é jogada fora. */

export interface MudancasNaHora<C extends { id: string }> {
  /** A leitura começa: devolve a vez dela, para o `porCima` quando ela chegar. */
  comecarLeitura(): number;
  /** O card mudou na tela: na hora, a caminho do servidor (`aCaminho`), ou com a resposta (ou a recusa) dele. */
  mudou(card: C, aCaminho: boolean): void;
  /** A leitura da vez `vez` chegou: os cards que vão por cima dela, ou null quando ela é mais velha que uma já posta. */
  porCima(vez: number): C[] | null;
}

export function criarMudancasNaHora<C extends { id: string }>(): MudancasNaHora<C> {
  let vez = 0;
  let ultimaPosta = 0;
  const mudancas = new Map<string, { card: C; vez: number; aCaminho: boolean }>();
  return {
    comecarLeitura: () => ++vez,
    mudou(card, aCaminho) {
      mudancas.set(card.id, { card, vez: ++vez, aCaminho });
    },
    porCima(daLeitura) {
      if (daLeitura < ultimaPosta) return null;
      ultimaPosta = daLeitura;
      const vao: C[] = [];
      for (const [id, m] of mudancas) {
        if (m.aCaminho || m.vez > daLeitura) vao.push(m.card);
        else mudancas.delete(id);
      }
      return vao;
    },
  };
}
