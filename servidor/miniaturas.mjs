/* As miniaturas dos Arquivos da escrita (21/12/2026): só o popup do arquivo mostra, e ele lê o roteiro aberto. A lista
   de roteiros não as leva (eram uns 15 KB por arquivo, em até 2000 roteiros a cada carga da Biblioteca). */

/** A meta como a lista de roteiros manda: os `arquivos` sem a `miniatura` de cada um; o resto igual. */
export function metaSemAsMiniaturas(meta) {
  const arquivos = meta?.arquivos;
  if (!arquivos || typeof arquivos !== 'object') return meta;
  const sem = (d) => {
    if (!d || typeof d !== 'object') return d;
    const { miniatura: _, ...resto } = d;
    return resto;
  };
  return { ...meta, arquivos: Object.fromEntries(Object.entries(arquivos).map(([chave, d]) => [chave, sem(d)])) };
}
