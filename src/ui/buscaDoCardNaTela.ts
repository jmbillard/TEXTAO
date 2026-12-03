import { apelidoDaClaquete, apelidoDaProducao } from '../dados/apelidos';
import { bateNoCard, bateNosCampos } from '../modelo/buscaDoCard';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { keysDaAtracao } from '../modelo/vocabularios';

/* A busca do card no navegador (#458): a regra única de `modelo/buscaDoCard.ts` com o que só a tela sabe, o apelido da
   Produção e as keys da atração. A Agenda, as Produções e o Hoje buscam o card por aqui. */

/** O card bate com o termo da lupa (a busca vazia não acha nada: quem filtra decide o que fazer sem termo). */
export const bateNoCardDaTela = (c: CardDaProducao, termo: string): boolean =>
  bateNoCard(c, termo, { apelido: apelidoDaProducao(c.producao ?? c.id) || apelidoDaClaquete(c.claquete), keys: keysDaAtracao(c.atracao) });

/** O roteiro que ainda não tem card (a fila da Agenda) pela mesma regra: o nome, a atração e as keys dela, as pessoas. */
export const bateNoRoteiroDaTela = (termo: string, nomes: readonly (string | undefined)[], atracao: string | undefined): boolean =>
  bateNosCampos(termo, [...nomes, atracao, ...keysDaAtracao(atracao ?? '')]);
