/* A troca Coluna ⇄ Página no editor do roteiro (#393): "a coluna sendo cortada e se separando". Indo para a Página, a
   coluna ganha uma linha de corte (um tracejado de tesoura) onde cada página termina, e os pedaços se afastam e viram as
   páginas, com a borda e a sombra delas aparecendo; voltando para a Coluna, as páginas se aproximam e se juntam numa
   coluna só, sem as emendas. O texto anda com a folha dele. A rolagem fica ancorada no bloco que estava à vista. Regra
   pura (as contas e os quadros); quem mede e anima é `ui/trocaDaFolha.ts`. */

/** A troca inteira, em ms (o corte e a separação). */
export const DURACAO_DA_TROCA = 380;
/** Na separação, a parte da troca em que a folha fica parada e só o corte aparece. */
const CORTE = 0.3;
/** Na junção, a parte da troca em que as páginas andam até se juntar (o resto é a emenda sumindo). */
const JUNTA = 0.72;

/** O índice do bloco à vista: o primeiro que ainda passa da `linha` (o alto da área à vista, embaixo do topo preso);
    com a tela abaixo do texto, o último; sem blocos, -1. */
export function blocoAVista(blocos: readonly { topo: number; fim: number }[], linha: number): number {
  if (!blocos.length) return -1;
  const i = blocos.findIndex((b) => b.fim > linha);
  return i < 0 ? blocos.length - 1 : i;
}

/** Quanto cada folha anda: o mesmo que o primeiro bloco que está nela (o `topo` na folha, o `dy` do bloco); a folha
    sem bloco (o pé, a decupagem) anda como a de cima. */
export function deslocamentoDasFolhas(folhas: readonly { topo: number; altura: number }[], blocos: readonly { topo: number; dy: number }[]): number[] {
  let antes = 0;
  return folhas.map((f) => {
    const b = blocos.find((x) => x.topo >= f.topo && x.topo < f.topo + f.altura);
    if (b) antes = b.dy;
    return antes;
  });
}

export type Sentido = 'separar' | 'juntar';

/** Um quadro da folha: onde ela está (`y`, o deslocamento vertical), a linha de corte (0 a 1) e a borda e a sombra da
    página (0 a 1). `suave`: o trecho até o próximo quadro anda na curva do app. */
export interface QuadroDaFolha {
  offset: number;
  y: number;
  corte: number;
  borda: number;
  suave?: boolean;
}

/** Os quadros de uma folha, de `de` a `para` (o deslocamento). */
export function quadrosDaFolha(sentido: Sentido, de: number, para: number): QuadroDaFolha[] {
  if (sentido === 'separar')
    return [
      { offset: 0, y: de, corte: 0, borda: 0 },
      { offset: CORTE, y: de, corte: 1, borda: 0, suave: true },
      { offset: 1, y: para, corte: 0, borda: 1 },
    ];
  return [
    { offset: 0, y: de, corte: 0, borda: 1, suave: true },
    { offset: JUNTA, y: para, corte: 1, borda: 0 },
    { offset: 1, y: para, corte: 0, borda: 0 },
  ];
}

/** Os quadros de um bloco do texto: anda com a folha dele, nos mesmos tempos, de `dy` até o lugar dele. */
export const quadrosDoBloco = (sentido: Sentido, dy: number) => quadrosDaFolha(sentido, dy, 0).map(({ offset, y, suave }) => ({ offset, y, suave }));
