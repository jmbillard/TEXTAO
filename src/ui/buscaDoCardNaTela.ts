import { apelidoDaProducao, apelidoDoRoteiro } from '../dados/apelidos';
import { codigoDasVersoesLigado, type Andamento, type Resumo } from '../dados/armazenamento';
import { nomeInteiroNaAgenda } from '../modelo/agendaNaSanfona';
import { letraEVersaoDoRoteiro, marcaDaLetraEVersao } from '../modelo/letraEVersao';
import { nomeESeloNaTela, nomeSemOCodigoSolto, sufixoDasVersoes } from '../modelo/versoesDoRoteiro';
import { versoesDoCard, versoesDoResumo } from './Apelido';
import { claqueteParaMostrar } from './fila';
import { bateNoCard, bateNosCampos } from '../modelo/buscaDoCard';
import type { CardDaProducao } from '../modelo/producoesPorPraca';
import { keysDaAtracao } from '../modelo/vocabularios';

/* A busca do card no navegador (#458): a regra única de `modelo/buscaDoCard.ts` com o que só a tela sabe, o apelido da
   Produção e as keys da atração. A Agenda, as Produções e o Hoje buscam o card por aqui. */

/** O card bate com o termo da lupa (a busca vazia não acha nada: quem filtra decide o que fazer sem termo). */
export const bateNoCardDaTela = (c: CardDaProducao, termo: string, visto?: string): boolean =>
  bateNoCard(c, termo, { apelido: apelidoDaProducao(c.producao ?? c.id), keys: keysDaAtracao(c.atracao), visto });

/** O roteiro que ainda não tem card (a fila da Agenda) pela mesma regra: o nome, a atração e as keys dela, as pessoas. */
export const bateNoRoteiroDaTela = (termo: string, nomes: readonly (string | undefined)[], atracao: string | undefined): boolean =>
  bateNosCampos(termo, [...nomes, atracao, ...keysDaAtracao(atracao ?? '')]);

/** O card da Agenda bate com o termo? Pelo que está escrito nele (o nome com a praça e o código) e pelo guardado. */
export function bateNaAgenda(termo: string, r: Resumo, andamento: Andamento | undefined): boolean {
  const card = andamento?.card;
  const nome = card ? apelidoDaProducao(card.producao ?? card.id) || card.claquete : claqueteParaMostrar(r.meta, andamento, r.id);
  const versoes = (card ? versoesDoCard(card) : versoesDoResumo(r))?.lista ?? [];
  const naTela = nomeESeloNaTela(nomeSemOCodigoSolto(nome, versoes, true), card ? card.letraEVersao : marcaDaLetraEVersao(letraEVersaoDoRoteiro(r.meta)));
  const visto = nomeInteiroNaAgenda(naTela.nome, card ? card.praca : r.meta.praca, codigoDasVersoesLigado() ? sufixoDasVersoes(versoes) : '', naTela.selo);
  if (card) return bateNoCardDaTela(card, termo, visto);
  return bateNoRoteiroDaTela(termo, [r.meta.claquete, r.meta.titulo, r.meta.redator, r.meta.editor, apelidoDoRoteiro(r.id), visto], r.meta.programa);
}
