/* O banco de atrações (#510), na tela da Fila, no modelo do banco de filmes (#420): mais uma aba da Agenda da Fila
   ("exibição · entrada · entrega · banco"); o cadastro inteiro das atrações numa grade compacta, agrupada pela categoria
   (os grupos são os da Configuração › Atrações, `gruposPorCategoria`, com "sem categoria" no fim); a lupa busca no banco
   inteiro e o clique abre a ficha da atração. Regras puras. */

import { gruposPorCategoria } from './atracoesDaConfiguracao.ts';

/** Uma atração como o banco lê (o cadastro tem mais). */
export interface AtracaoNoBanco {
  id: string;
  nome: string;
  categoria?: string;
  keys: readonly { id: string; key: string }[];
}

/** O texto como a busca compara: sem caixa e sem acento. */
const comparavel = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** As atrações que a lupa acha no banco inteiro: o termo no nome, na categoria ou numa key (sem caixa e sem acento), em
    ordem alfabética. Sem termo, nenhuma (a grade fica). */
export function buscarNoBancoDeAtracoes<A extends AtracaoNoBanco>(atracoes: readonly A[], termo: string): A[] {
  const q = comparavel(termo.trim());
  if (!q) return [];
  return atracoes.filter((a) => [a.nome, a.categoria ?? '', ...a.keys.map((k) => k.key)].some((t) => comparavel(t).includes(q))).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}

/** Os grupos do banco: um por categoria, na ordem das opções do campo, com "sem categoria" no fim; cada grupo em ordem
    alfabética. */
export const gruposDoBanco = <A extends AtracaoNoBanco>(atracoes: readonly A[], categorias: readonly string[]) => gruposPorCategoria(atracoes, categorias, null);

/** O dado secundário da atração na grade (o que o ano é para o filme): as keys, como a claquete começa. */
export const linhaDaAtracao = (a: AtracaoNoBanco): string => a.keys.map((k) => k.key).join(' · ');
