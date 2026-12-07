/* O banco de atrações (#510), na tela da Fila, no modelo do banco de filmes (#420): uma segunda forma de ver a Fila
   ("fila · banco"), lembrada por pessoa; o cadastro inteiro das atrações numa grade compacta, agrupada pela categoria
   (os grupos são os da Configuração › Atrações, `gruposPorCategoria`, com "sem categoria" no fim); a lupa busca no banco
   inteiro e o clique abre a ficha da atração. Regras puras, as mesmas no servidor (que confere a preferência) e no
   navegador. Só sintaxe que o Node apaga. */

import { gruposPorCategoria } from './atracoesDaConfiguracao.ts';

/** As formas de ver a Fila: a fila dos roteiros (sem escolha) e o banco de atrações. */
export type FormaDaFila = 'fila' | 'banco';
export const FORMAS_DA_FILA: readonly FormaDaFila[] = ['fila', 'banco'];
/** A preferência da pessoa (#101): a forma de ver a Fila. */
export const CHAVE_DA_FORMA_DA_FILA = 'fila.forma';

/** Sem escolha, a fila. */
export const formaDaFila = (preferencias: Record<string, unknown>): FormaDaFila => {
  const v = preferencias[CHAVE_DA_FORMA_DA_FILA];
  return FORMAS_DA_FILA.includes(v as FormaDaFila) ? (v as FormaDaFila) : 'fila';
};
/** O motivo de recusar o valor da preferência, ou null quando ele vale. */
export const recusaDaFormaDaFila = (valor: unknown): string | null => (FORMAS_DA_FILA.includes(valor as FormaDaFila) ? null : 'Forma da Fila desconhecida: escolha a fila ou o banco.');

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
