/**
 * A praça na revisão (#240): a escolha só fica liberada para o roteiro que veio do upload ou do colar do Word. O roteiro
 * que chega pela redação (o Roteiro escrito no PROMeiro, `escritoDe`), no fluxo certo e completo, já traz a praça, e ela
 * fica travada. O da redação que chegou sem a praça ainda escolhe: o fluxo não veio completo.
 */
export function pracaNaRevisao(r: { escritoDe?: string; original?: unknown; meta: { praca?: string } }): { travada: boolean; motivo?: string } {
  if (r.escritoDe && (r.meta.praca ?? '').trim()) return { travada: true, motivo: 'A praça veio com o roteiro da redação' };
  return { travada: false };
}
