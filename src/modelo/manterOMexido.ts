/* A releitura com rascunho aberto: o servidor manda o novo (`chegou`), e o que a pessoa já mexeu no `rascunho` (diferente
   da `base`, o que ele tinha mandado antes) fica. Desce pelos objetos e pelas listas do mesmo tamanho, para um campo
   mexido não segurar o dado velho dos outros; lista que mudou de tamanho nos dois lados fica a da pessoa. */

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const objeto = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function manterOMexido<T>(base: T, rascunho: T, chegou: T): T {
  if (igual(rascunho, base)) return chegou;
  if (igual(chegou, base)) return rascunho;
  if (Array.isArray(base) && Array.isArray(rascunho) && Array.isArray(chegou) && base.length === rascunho.length && base.length === chegou.length)
    return rascunho.map((v, i) => manterOMexido(base[i], v, chegou[i])) as T;
  if (objeto(base) && objeto(rascunho) && objeto(chegou))
    return Object.fromEntries([...new Set([...Object.keys(chegou), ...Object.keys(rascunho)])].map((k) => [k, manterOMexido(base[k], rascunho[k], chegou[k])])) as T;
  return rascunho;
}
