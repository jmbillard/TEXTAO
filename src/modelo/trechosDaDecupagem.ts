/* As mudanças nos trechos da Decupagem (#621), uma por vez: marcar, apagar e mudar o aproveitar ou a nota de um trecho,
   achado pelo id. A folha com a sala e a edição pela Pauta (pelo servidor) gravam pela mesma regra: cada mudança passa
   pela lista guardada de agora, e o trecho que outra pessoa marcou fica. */
import type { TrechoDaDecupagem } from './tipos';

export type MudancaNosTrechos = { marcar: TrechoDaDecupagem } | { apagar: string } | { mudar: string; usar?: boolean; nota?: string };

/** A lista com a mudança. O trecho marcado que já está nela (a mesma mudança de novo) entra uma vez só. */
export function mudarOsTrechos(trechos: readonly TrechoDaDecupagem[], m: MudancaNosTrechos): TrechoDaDecupagem[] {
  if ('marcar' in m) {
    if (trechos.some((t) => t.id === m.marcar.id)) return [...trechos];
    return [...trechos, m.marcar].sort((a, b) => (a.arquivo === b.arquivo ? a.ini - b.ini : 0));
  }
  if ('apagar' in m) return trechos.filter((t) => t.id !== m.apagar);
  const { mudar: id, ...parte } = m;
  return trechos.map((t) => (t.id === id ? { ...t, ...parte } : t));
}

const texto = (v: unknown, max: number) => typeof v === 'string' && v.length <= max;
const segundos = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

function trechoValido(t: unknown): TrechoDaDecupagem | null {
  if (!t || typeof t !== 'object') return null;
  const { id, arquivo, caminho, ini, fim, usar, nota } = t as Record<string, unknown>;
  if (!texto(id, 100) || !id || !texto(arquivo, 500) || !texto(caminho, 2000) || !texto(nota, 2000)) return null;
  if (!segundos(ini) || !segundos(fim) || fim <= ini || typeof usar !== 'boolean') return null;
  return { id: id as string, arquivo: arquivo as string, caminho: caminho as string, ini, fim, usar, nota: nota as string };
}

/** A mudança que chegou de fora (o pedido ao servidor), só com os campos de cada uma; null quando ela não se lê. */
export function mudancaValida(m: unknown): MudancaNosTrechos | null {
  if (!m || typeof m !== 'object') return null;
  const o = m as Record<string, unknown>;
  if ('marcar' in o) {
    const marcar = trechoValido(o.marcar);
    return marcar && { marcar };
  }
  if ('apagar' in o) return texto(o.apagar, 100) ? { apagar: o.apagar as string } : null;
  if (!texto(o.mudar, 100)) return null;
  if (o.usar !== undefined && typeof o.usar !== 'boolean') return null;
  if (o.nota !== undefined && !texto(o.nota, 2000)) return null;
  if (o.usar === undefined && o.nota === undefined) return null;
  return { mudar: o.mudar as string, ...(o.usar !== undefined && { usar: o.usar as boolean }), ...(o.nota !== undefined && { nota: o.nota as string }) };
}
