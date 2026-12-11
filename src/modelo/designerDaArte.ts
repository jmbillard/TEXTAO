import { nomeComparavel } from './ligarPeloNome.ts';

/* O designer da arte (#541; o verbete **Designer da arte** do glossário): quem foi posto numa arte do card. Quem tem
   uma arte é designer do card; tirar a última arte da pessoa não a tira do card; tirar a pessoa do card tira dela as
   artes. A arte sem ninguém vale para todos os designers do card. Regras puras, as mesmas no servidor e na tela. */

const mesma = (a: string, b: string) => nomeComparavel(a) === nomeComparavel(b);
const tem = (lista: readonly string[], nome: string) => lista.some((x) => mesma(x, nome));

/** Os designers do card somados aos das artes, sem repetir, na ordem em que aparecem (os do card primeiro). */
export function designersComAsArtes(doCard: readonly string[], dasArtes: readonly (readonly string[])[]): string[] {
  const todos: string[] = [];
  for (const nome of [...doCard, ...dasArtes.flat()]) if (nome.trim() && !tem(todos, nome)) todos.push(nome);
  return todos;
}

/** A pessoa posta na arte: entra no fim, uma vez só. */
export const porNaArte = (designers: readonly string[], nome: string): string[] => (tem(designers, nome) ? [...designers] : [...designers, nome]);

/** A pessoa tirada da arte (as outras ficam). */
export const tirarDaArte = (designers: readonly string[], nome: string): string[] => designers.filter((x) => !mesma(x, nome));

/**
 * A pessoa tirada do card sai de todas as artes. A arte que fica sem ninguém sai da lista.
 * @param artes { chave da arte: as pessoas dela }
 * @returns as artes sem a pessoa e as chaves das artes de que ela saiu
 */
export function tirarDoCard(artes: Readonly<Record<string, readonly string[]>>, nome: string): { artes: Record<string, string[]>; de: string[] } {
  const de = Object.keys(artes).filter((k) => tem(artes[k], nome));
  if (!de.length) return { artes: artes as Record<string, string[]>, de };
  const resto: Record<string, string[]> = {};
  for (const [k, lista] of Object.entries(artes)) {
    const sem = tirarDaArte(lista, nome);
    if (sem.length) resto[k] = sem;
  }
  return { artes: resto, de };
}

/** As opções do balão da arte: os designers do card primeiro, depois os outros designers ativos ("entra no card"); a
    linha de quem usa diz "você". */
export function opcoesDaArte(doCard: readonly string[], ativos: readonly string[], voce: string | null): { id: string; nome: string; nota: string; desligada: boolean }[] {
  return designersComAsArtes(doCard, [ativos]).map((nome) => ({ id: nome, nome, nota: voce && mesma(nome, voce) ? 'você' : tem(doCard, nome) ? '' : 'entra no card', desligada: false }));
}
