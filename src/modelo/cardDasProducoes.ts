import { nomeComparavel } from './ligarPeloNome';
import { ARRASTA_PARA, COLUNAS_DO_BLOCO, type ColunaDoBloco } from './producoesPorPraca';

/* O card das Produções na C3 (#402, o protótipo do #398): as bolinhas dos designers, o
   "+" de pegar e as setas do teclado. Só as regras; a peça é o CardDaTela (src/ui/Producoes.tsx). */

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
