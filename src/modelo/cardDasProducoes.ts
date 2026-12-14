import { nomeComparavel } from './ligarPeloNome';
import { EM_APROVACAO, etiquetaComparavel } from './etiquetas';
import { ARRASTA_PARA, COLUNAS_DO_BLOCO, ordemDosCards, type CardDaProducao, type ColunaDoBloco } from './producoesPorPraca';

/* O card das Produções na C3 (#402, o protótipo do #398): a lista das artes com limite, as bolinhas dos designers, o
   "+" de pegar e as setas do teclado. Só as regras; a peça é o CardDaTela (src/ui/Producoes.tsx). */

/** Quantas artes o card mostra antes do "+N". */
export const LIMITE_DE_ARTES = 5;

/** As artes à vista no card: até o limite, e o resto no "+N" (que abre a lista toda). Uma só a mais não vira "+1": ela
    cabe no lugar do botão. Aberta, todas. */
export function artesAVista<T>(lista: readonly T[], aberta: boolean, limite = LIMITE_DE_ARTES): { visiveis: T[]; resto: number } {
  if (aberta || lista.length <= limite + 1) return { visiveis: [...lista], resto: 0 };
  return { visiveis: lista.slice(0, limite), resto: lista.length - limite };
}

/** Quantas bolinhas de designer o card mostra sem o "+N". */
export const BOLINHAS_NO_MAXIMO = 3;

/** As bolinhas dos designers: até 3, uma para cada; com 4 ou mais, 2 e o "+N" com os outros (o nome de todos na dica). */
export function bolinhasDosDesigners(designers: readonly string[]): { visiveis: string[]; resto: string[] } {
  if (designers.length <= BOLINHAS_NO_MAXIMO) return { visiveis: [...designers], resto: [] };
  return { visiveis: designers.slice(0, BOLINHAS_NO_MAXIMO - 1), resto: designers.slice(BOLINHAS_NO_MAXIMO - 1) };
}

/** O que o "+" do card faz: na Entrada, `pegar` (a pessoa entra como designer e o card vai para Produzindo, o mesmo do
    "Produzir"); em Produzindo e no Entregue, `juntar` (a pessoa entra como designer junto de quem já está, o mesmo do
    Atribuir do card aberto; o card fica na etapa em que está e nenhuma arte muda). Nada no card que já é da pessoa,
    sem designer ligado ou sem poder mexer no card (`mexe`: as ações do card, a mesma regra dos botões da etapa). */
export function maisDoCard({ etapa, designers, voce, mexe }: { etapa: ColunaDoBloco; designers: readonly string[]; voce: string | null; mexe: boolean }): 'pegar' | 'juntar' | null {
  if (!voce || !mexe) return null;
  if (designers.some((d) => nomeComparavel(d) === nomeComparavel(voce))) return null;
  return etapa === 'entrada' ? 'pegar' : 'juntar';
}

/** Para onde ← e → levam o card em foco (no computador, para quem não arrasta): a primeira coluna naquele sentido para
    onde o arrasto também leva (ARRASTA_PARA); na ponta, nenhuma. */
export function destinoPelaSeta(etapa: ColunaDoBloco, lado: 'esquerda' | 'direita'): ColunaDoBloco | null {
  const i = COLUNAS_DO_BLOCO.indexOf(etapa);
  const naquele = lado === 'direita' ? COLUNAS_DO_BLOCO.slice(i + 1) : COLUNAS_DO_BLOCO.slice(0, i).reverse();
  return naquele.find((k) => ARRASTA_PARA[etapa].includes(k)) ?? null;
}

/** O card "Em aprovação": a etiqueta da arte (a automática, com todas as artes feitas, ou a do Trello), sem caixa nem
    acento. */
export const emAprovacao = (c: CardDaProducao) => !!c.etiquetas?.some((e) => etiquetaComparavel(e.nome) === etiquetaComparavel(EM_APROVACAO));

/** A seção "Em aprovação" no topo da Produzindo (#402): os cards em aprovação, na ordem dos cards (`ordemDosCards`), e os
    outros, que seguem embaixo com as divisórias de sempre. Só separa: o status muda pelo card, nunca pela seção. */
export function separarEmAprovacao(cards: readonly CardDaProducao[]): { emAprovacao: CardDaProducao[]; outros: CardDaProducao[] } {
  return { emAprovacao: cards.filter(emAprovacao).sort(ordemDosCards), outros: cards.filter((c) => !emAprovacao(c)) };
}

/** A coluna do Kanban com a seção (#402): na Produzindo, `separarEmAprovacao`; nas outras, todos os cards vão para os
    dias. */
export const secaoDaColuna = (k: ColunaDoBloco, cards: readonly CardDaProducao[]) => (k === 'produzindo' ? separarEmAprovacao(cards) : { emAprovacao: [], outros: [...cards] });
