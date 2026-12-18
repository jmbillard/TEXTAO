/* Marcar vários itens de uma lista, a regra pura (#599): o Ctrl + clique alterna um, o Shift + clique soma o trecho da
   última clicada até ali, e o lote tem um máximo. Vale para as artes da revisão (`artesDaRevisao`) e para o `useMarcar`
   das listas da tela. */

/** O Ctrl + clique: o `id` entra na marcação, ou sai dela. */
export const alternarMarca = (marcadas: readonly string[], id: string): string[] => (marcadas.includes(id) ? marcadas.filter((x) => x !== id) : [...marcadas, id]);

/**
 * O Shift + clique: o trecho de `ordem` da `ancora` (a última clicada) até `id`, somado às marcadas. Sem âncora, só
 * alterna o `id`; com a âncora fora da lista, o trecho é só o `id`.
 */
export function marcarTrecho(marcadas: readonly string[], ordem: readonly string[], ancora: string | null, id: string): string[] {
  if (!ancora) return alternarMarca(marcadas, id);
  const i = ordem.indexOf(ancora);
  const j = ordem.indexOf(id);
  const [de, ate] = i < 0 ? [j, j] : [Math.min(i, j), Math.max(i, j)];
  return [...new Set([...marcadas, ...ordem.slice(de, ate + 1)])];
}

/** As marcadas até o `maximo`, na ordem em que entraram; `passou`: alguma ficou de fora. */
export function ateOMaximo(marcadas: readonly string[], maximo: number): { marcadas: string[]; passou: boolean } {
  return { marcadas: marcadas.slice(0, maximo), passou: marcadas.length > maximo };
}
