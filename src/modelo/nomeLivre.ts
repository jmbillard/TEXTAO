import { nomeComparavel } from './ligarPeloNome';

/**
 * O nome escrito na busca que a lista de nomes oferece para usar mesmo fora da lista (o redator que não está no
 * cadastro): só quando ele não é igual a um nome da lista (sem caixa, acento e pontuação). '' quando não oferece. Quem
 * mostra põe a opção depois das que a busca achou, para o Enter escolher a primeira achada (a `ListaDeNomes` e o balão
 * do redator nas Pendências).
 */
export function nomeLivre(busca: string, nomes: readonly string[]): string {
  const t = busca.trim();
  if (!t) return '';
  const igual = nomeComparavel(t);
  return nomes.some((n) => nomeComparavel(n) === igual) ? '' : t;
}

/** O texto da opção do nome livre. */
export const usarONome = (nome: string) => `Usar “${nome}”`;
