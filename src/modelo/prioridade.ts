/* A prioridade (#247): uma cara só em todo o app, o grifo (marca-texto) na claquete. Com ou sem: não existe mais a
   MÉDIA (ela só servia aos filmes do começo do mês que ainda não tinham arte); o dado guardado com MÉDIA continua lá e
   se lê como "sem prioridade". A prioridade vem da lista que chega por e-mail (o fluxo PROMO: PRIORIDADE grava na
   tabela prioridade); o ajuste à mão (o clique direito no título) vale mais que ela até a lista seguinte mudar aquela
   claquete. Regras puras: o servidor guarda e a tela mostra. */

/** O texto sem caixa nem acento. */
const comparavel = (v: unknown) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toUpperCase();

/** A prioridade guardada é a ALTA (sem caixa nem acento)? A MÉDIA e o resto são "sem prioridade". */
export const ehAlta = (valor: unknown): boolean => comparavel(valor) === 'ALTA';

/** O nível que a tela e a linha do tempo leem: 'ALTA' ou nada (a MÉDIA, o vazio e o resto). */
export const nivelDaPrioridade = (valor: unknown): 'ALTA' | null => (ehAlta(valor) ? 'ALTA' : null);

/**
 * O ajuste à mão: com ou sem, e como a lista do e-mail estava para aquela claquete quando ele foi feito (`listaEra`).
 * `em` e `por` só registram quando e quem.
 */
export interface PrioridadeAMao {
  com: boolean;
  listaEra: boolean;
  em?: string;
  por?: string;
}

/** O ajuste de agora: `com` ou sem, com a lista como ela está agora para a claquete. */
export const ajusteAMao = (com: boolean, listaAgora: boolean, registro: { em?: string; por?: string } = {}): PrioridadeAMao => ({ com, listaEra: listaAgora, ...registro });

/**
 * A prioridade que vale: o ajuste à mão enquanto a lista continua como estava quando ele foi feito; quando a lista
 * seguinte muda aquela claquete (ela entra ou sai da lista), vale a lista. Sem ajuste, a lista.
 */
export function prioridadeQueVale(naLista: boolean, aMao: PrioridadeAMao | null | undefined): boolean {
  return aMao && aMao.listaEra === naLista ? aMao.com : naLista;
}

/** O ajuste guardado em texto (JSON), de volta; o que não é ajuste fica de fora (null). */
export function lerAjuste(texto: string | null | undefined): PrioridadeAMao | null {
  if (!texto) return null;
  try {
    const v = JSON.parse(texto) as Partial<PrioridadeAMao> | null;
    if (!v || typeof v !== 'object' || Array.isArray(v) || typeof v.com !== 'boolean' || typeof v.listaEra !== 'boolean') return null;
    return { com: v.com, listaEra: v.listaEra, ...(typeof v.em === 'string' ? { em: v.em } : {}), ...(typeof v.por === 'string' ? { por: v.por } : {}) };
  } catch {
    return null;
  }
}

/** Os dois itens do menu do título. */
export const COM_PRIORIDADE = 'Com prioridade';
export const SEM_PRIORIDADE = 'Sem prioridade';
