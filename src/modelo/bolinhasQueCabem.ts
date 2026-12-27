/** Quantas pessoas aparecem, no máximo, nas bolinhas de quem está junto (as outras vão no "+N"). */
export const PESSOAS_NA_FILA = 5;

/** Quantas bolinhas de `largura` px, uma a cada `passo` px, cabem em `espaco`; nunca menos de uma. A `folga` é o
    arredondamento das caixas: negativa, na dúvida cabe uma a menos. */
export function bolinhasQueCabem({ espaco, largura, passo, folga = 0.5 }: { espaco: number; largura: number; passo: number; folga?: number }): number {
  return Math.max(1, Math.floor((espaco - largura + folga) / passo) + 1);
}

/** Quem aparece quando cabem `cabem` bolinhas: todos ou, se não der, os primeiros e o `resto` (o N do "+N", que ocupa
    uma bolinha). No pior caso, só o "+N". */
export function quemAparece<T>(pessoas: readonly T[], cabem: number): { visiveis: T[]; resto: number } {
  const visiveis = pessoas.length <= Math.min(cabem, PESSOAS_NA_FILA) ? [...pessoas] : pessoas.slice(0, Math.min(cabem - 1, PESSOAS_NA_FILA));
  return { visiveis, resto: pessoas.length - visiveis.length };
}
