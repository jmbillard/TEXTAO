import type { Meta } from './tipos';

/*
  O uso de IA da arte (#548): sem IA (0) e os quatro níveis do campo do Trello e do Teable, na ordem do menor para o
  maior. Segue a regra da complexidade: o clique sobe um nível e, depois do último, volta ao começo (aqui, a sem IA);
  só a arte com IA fica guardada; o card leva o maior nível das artes a produzir.
*/

/** O nível do uso de IA de uma arte: 0 é sem IA; de 1 a 4, as faixas do campo do Trello e do `uso_IA` do Teable. */
export type UsoDeIa = 0 | 1 | 2 | 3 | 4;
export type UsoDeIaMarcado = Exclude<UsoDeIa, 0>;

export const MAIOR_USO_DE_IA = 4;

/** O nome de cada nível, como as opções do campo do Trello (a ordem delas no quadro é a inversa). */
export const NOME_DO_USO_DE_IA: Record<UsoDeIa, string> = { 0: 'sem IA', 1: '05% - 20%', 2: '25% - 45%', 3: '50% - 75%', 4: '80% - 100%' };

/** O nível como a tela diz, na linha do tempo e no controle: o número da escala de 0 a 4 (as faixas ficam no Trello e no Teable). */
export const textoDoUsoDeIa = (n: UsoDeIa): string => (n ? `nível ${n} de ${MAIOR_USO_DE_IA}` : 'sem IA');

const marcado = (v: unknown): v is UsoDeIaMarcado => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= MAIOR_USO_DE_IA;

/** O nível que chegou de fora (o envio, a rota, o Teable): o que não é um nível vale sem IA. */
export const nivelDeUsoDeIa = (v: unknown): UsoDeIa => {
  const n = typeof v === 'string' && v.trim() ? Number(v) : v;
  return marcado(n) ? n : 0;
};

/** O nível depois do clique: sobe um, e do último volta a sem IA. */
export const proximoUsoDeIa = (n: UsoDeIa): UsoDeIa => (n === MAIOR_USO_DE_IA ? 0 : ((n + 1) as UsoDeIa));

/** O uso de IA da arte (pela chave): a sem marca está sem IA. */
export const usoDeIaDaArte = (meta: Pick<Meta, 'usoDeIa'>, chave: string): UsoDeIa => nivelDeUsoDeIa(meta.usoDeIa?.[chave]);

/**
 * O uso de IA novo de uma arte nas marcas ({ chave: 1 a 4 }; a sem IA não é guardada): com `nivel`, a arte fica nele
 * (repetir não muda nada); sem ele, sobe um nível, e do último volta a sem IA.
 */
export function usoDeIaNoNivel(marcas: Record<string, number> | undefined, chave: string, nivel: UsoDeIa | null = null) {
  const atuais = marcas && typeof marcas === 'object' ? marcas : {};
  const antes = nivelDeUsoDeIa(atuais[chave]);
  const depois = nivel ?? proximoUsoDeIa(antes);
  const resto = { ...atuais };
  delete resto[chave];
  const novas = depois ? { ...resto, [chave]: depois } : resto;
  return { marcas: Object.keys(novas).length ? (novas as Record<string, UsoDeIaMarcado>) : undefined, antes, depois };
}

/** O clique na estrelinha da arte: sobe um nível (sem IA → 1 → … → 4 → sem IA). Devolve as marcas novas. */
export function subirUsoDeIa(meta: Pick<Meta, 'usoDeIa'>, chave: string): Pick<Meta, 'usoDeIa'> {
  return { usoDeIa: usoDeIaNoNivel(meta.usoDeIa, chave).marcas };
}

/** O uso de IA do card: o maior das artes a produzir (a que já existe não conta); sem nenhuma com IA, sem IA. */
export const usoDeIaDoCard = (artes: readonly { existe?: boolean; usoDeIa?: unknown }[]): UsoDeIa =>
  Math.max(0, ...artes.filter((a) => !a.existe).map((a) => nivelDeUsoDeIa(a.usoDeIa))) as UsoDeIa;
