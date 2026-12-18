/* As Atrações da Configuração (#220), regras puras, as mesmas no servidor (que decide) e no navegador:
   - a key única: cada key aponta para uma atração só; a mesma key em duas é um conflito, avisado no topo da página com
     o "fica com…", e até alguém resolver o PROMeiro pergunta qual das atrações é (vocabularios.ts);
   - as pastas por área: o Projeto é só do design; o Output, do design e da edição; a base da edição (EDIT RJ / EDIT SP)
     não é guardada, sai da regra das bases (basesDaEdicao.ts). Cada área muda só os campos das pastas dela;
   - os grupos por categoria, com o filtro e o grupo "sem categoria".
   Só sintaxe que o Node apaga. */

export type PastaDaArea = 'projeto' | 'output';

/** Uma atração como as regras leem (a lista dos cadastros tem mais). */
export interface AtracaoComKeys {
  id: string;
  nome: string;
  categoria?: string;
  keys: { id: string; key: string }[];
}

export interface ConflitoDeKey {
  /** a key, como a comparação vê (maiúsculas, sem acento, espaço simples) */
  key: string;
  /** as atrações com ela, na ordem da lista, com o registro da key de cada uma */
  atracoes: { id: string; nome: string; keyId: string }[];
}

/** A key como a pauta e o n8n escrevem e como se compara, a regra única do servidor e das telas: maiúsculas, sem
    acento, o "&" vira "E", a pontuação vira espaço, espaço simples. */
export const keyComparavel = (k: string) =>
  String(k ?? '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, 'E')
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** As keys que estão em mais de uma atração, na ordem em que aparecem. */
export function conflitosDasKeys(atracoes: readonly AtracaoComKeys[]): ConflitoDeKey[] {
  const porKey = new Map<string, ConflitoDeKey['atracoes']>();
  for (const a of atracoes)
    for (const k of a.keys) {
      const c = keyComparavel(k.key);
      if (!c) continue;
      const lista = porKey.get(c) ?? porKey.set(c, []).get(c)!;
      if (!lista.some((x) => x.id === a.id)) lista.push({ id: a.id, nome: a.nome, keyId: k.id });
    }
  return [...porKey].filter(([, l]) => l.length > 1).map(([key, atracoes]) => ({ key, atracoes }));
}

/** As pastas que a pessoa muda, pelas permissões: o design (quem pega as Produções) muda o Projeto e o Output; a edição
    (quem edita chamadas), só o Output; o admin (a Configuração), as duas. */
export function pastasQuePodeMudar(permissoes: readonly string[]): PastaDaArea[] {
  const design = permissoes.includes('producoes') || permissoes.includes('configuracao');
  const edicao = permissoes.includes('editar');
  return [...(design ? (['projeto'] as const) : []), ...(design || edicao ? (['output'] as const) : [])];
}

/** A área de uma fórmula de caminho do Teable, pelo nome (projeto_win → projeto; output_win → output). */
export function areaDaPasta(formula: string): PastaDaArea | null {
  const n = formula.trim().toLowerCase();
  return n.startsWith('projeto') ? 'projeto' : n.startsWith('output') ? 'output' : null;
}

/** Os campos que a pessoa muda: os das pastas dela, menos os que uma pasta de outra área também usa. */
export function camposQuePodeMudar(camposDasPastas: Partial<Record<PastaDaArea, readonly string[]>>, minhas: readonly PastaDaArea[]): string[] {
  const todos = [...new Set(Object.values(camposDasPastas).flatMap((l) => l ?? []))];
  return todos.filter((c) => (Object.entries(camposDasPastas) as [PastaDaArea, readonly string[]][]).every(([pasta, campos]) => !campos.includes(c) || minhas.includes(pasta)));
}

/** O grupo (e o filtro) das atrações sem categoria. */
export const SEM_CATEGORIA = 'sem categoria';

const daCategoria = (a: { categoria?: string }) => (a.categoria ?? '').trim() || SEM_CATEGORIA;

/** A ordem das categorias: as opções do campo, depois as outras que aparecem, e "sem categoria" no fim. */
function ordemDasCategorias(atracoes: readonly { categoria?: string }[], categorias: readonly string[]): string[] {
  const usadas = [...new Set(atracoes.map(daCategoria))];
  const fora = usadas.filter((c) => c !== SEM_CATEGORIA && !categorias.includes(c)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  return [...categorias, ...fora, SEM_CATEGORIA].filter((c) => usadas.includes(c));
}

/** As atrações agrupadas pela categoria, cada grupo em ordem alfabética; `filtro` deixa só um grupo. */
export function gruposPorCategoria<A extends { nome: string; categoria?: string }>(atracoes: readonly A[], categorias: readonly string[], filtro: string | null): { categoria: string; atracoes: A[] }[] {
  return ordemDasCategorias(atracoes, categorias)
    .filter((c) => !filtro || c === filtro)
    .map((categoria) => ({ categoria, atracoes: atracoes.filter((a) => daCategoria(a) === categoria).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) }));
}

/** Quantas atrações em cada categoria (as que têm alguma), na ordem dos grupos: os números dos filtros. */
export const contagemPorCategoria = (atracoes: readonly { categoria?: string }[], categorias: readonly string[]) =>
  ordemDasCategorias(atracoes, categorias).map((categoria) => ({ categoria, n: atracoes.filter((a) => daCategoria(a) === categoria).length }));
