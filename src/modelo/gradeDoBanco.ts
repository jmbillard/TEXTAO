/* Os grupos recolhidos do banco em grade (#514): a GradeDoBanco do banco de filmes (as pastas, #420) e do banco de
   atrações da Fila (as categorias, #510) lembra, por pessoa, os grupos que ela recolheu. Uma preferência só, com uma
   lista por banco: { 'banco.recolhidos': { filmes: ['novelas'], atracoes: ['sem'] } }. Regras puras, as mesmas no
   servidor (que confere a preferência) e no navegador. Só sintaxe que o Node apaga. */

/** Os bancos em grade que lembram os grupos recolhidos. */
export type BancoEmGrade = 'filmes' | 'atracoes';
export const BANCOS_EM_GRADE: readonly BancoEmGrade[] = ['filmes', 'atracoes'];
/** A preferência da pessoa (#101): os grupos recolhidos de cada banco, pelo id do grupo no DOM. */
export const CHAVE_DOS_GRUPOS_RECOLHIDOS = 'banco.recolhidos';
/** Quantos grupos cada lista aceita e o tamanho de cada id. */
const GRUPOS_NO_MAXIMO = 300;
const GRUPO_NO_MAXIMO = 120;

/** Os recolhidos de todos os bancos, como guardados. */
export type GruposRecolhidos = Partial<Record<BancoEmGrade, string[]>>;

const ehLista = (v: unknown): v is string[] => Array.isArray(v) && v.length <= GRUPOS_NO_MAXIMO && v.every((s) => typeof s === 'string' && s.length <= GRUPO_NO_MAXIMO);
const ehObjeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** O motivo de recusar o valor da preferência, ou null quando ele vale (um objeto com uma lista por banco conhecido). */
export const recusaDosGruposRecolhidos = (valor: unknown): string | null =>
  ehObjeto(valor) && Object.entries(valor).every(([b, l]) => BANCOS_EM_GRADE.includes(b as BancoEmGrade) && ehLista(l)) ? null : 'Grupos recolhidos inválidos: mande uma lista de grupos por banco (filmes, atracoes).';

/** Os grupos recolhidos de um banco; sem escolha (ou com a guardada que já não vale), nenhum. */
export const gruposRecolhidosDe = (preferencias: Record<string, unknown> | undefined, banco: BancoEmGrade): string[] => {
  const v = preferencias?.[CHAVE_DOS_GRUPOS_RECOLHIDOS];
  const l = ehObjeto(v) ? v[banco] : undefined;
  return ehLista(l) ? l : [];
};

/** O valor novo da preferência: a lista do banco trocada, as dos outros bancos como estavam (a vazia sai; o
    id comprido demais não é lembrado). */
export function comOsRecolhidos(preferencias: Record<string, unknown> | undefined, banco: BancoEmGrade, grupos: readonly string[]): GruposRecolhidos {
  const novo: GruposRecolhidos = {};
  for (const b of BANCOS_EM_GRADE) {
    const l = b === banco ? [...new Set(grupos)].filter((g) => g.length <= GRUPO_NO_MAXIMO).slice(0, GRUPOS_NO_MAXIMO) : gruposRecolhidosDe(preferencias, b);
    if (l.length) novo[b] = l;
  }
  return novo;
}
