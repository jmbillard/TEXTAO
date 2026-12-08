/* O banco de atrações (#510), na tela da Fila, no modelo do banco de filmes (#420): mais uma aba da Agenda da Fila
   ("exibição · entrada · entrega · banco"); o cadastro inteiro das atrações numa grade compacta, agrupada pela categoria
   (os grupos são os da Configuração › Atrações, `gruposPorCategoria`, com "sem categoria" no fim); a lupa busca no banco
   inteiro e o clique abre a ficha da atração. Regras puras. */

import { gruposPorCategoria } from './atracoesDaConfiguracao.ts';
import { palavrasDe, temTodas } from './bancoDeFilmes.ts';

/** Uma atração como o banco lê (o cadastro tem mais). */
export interface AtracaoNoBanco {
  id: string;
  nome: string;
  categoria?: string;
  keys: readonly { id: string; key: string }[];
}

/** As atrações que a lupa acha no banco inteiro, como a busca do banco de filmes: todas as palavras do termo, em
    qualquer ordem, no nome, na categoria ou nas keys (sem caixa e sem acento), em ordem alfabética. Sem termo, nenhuma
    (a grade fica). */
export function buscarNoBancoDeAtracoes<A extends AtracaoNoBanco>(atracoes: readonly A[], termo: string): A[] {
  const palavras = palavrasDe(termo);
  if (!palavras.length) return [];
  return atracoes.filter((a) => temTodas([a.nome, a.categoria ?? '', ...a.keys.map((k) => k.key)].join(' '), palavras)).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}

/** Os grupos do banco: um por categoria, na ordem das opções do campo, com "sem categoria" no fim; cada grupo em ordem
    alfabética. */
export const gruposDoBanco = <A extends AtracaoNoBanco>(atracoes: readonly A[], categorias: readonly string[]) => gruposPorCategoria(atracoes, categorias, null);

/** O dado secundário da atração na grade (o que o ano é para o filme): as keys, como a claquete começa. */
export const linhaDaAtracao = (a: AtracaoNoBanco): string => a.keys.map((k) => k.key).join(' · ');
