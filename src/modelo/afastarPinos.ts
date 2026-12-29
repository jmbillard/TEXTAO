/**
 * Os centros dos pinos de uma trilha, na ordem, afastados o bastante para um não cobrir o número do outro, sem passar
 * das pontas (0 e `total`). Quem já cabe fica onde está; sem lugar para todos, eles se repartem por igual.
 */
export function afastarPinos(centros: readonly number[], larguras: readonly number[], total: number, vao = 0): number[] {
  const n = centros.length;
  const minimo = (i: number) => (larguras[i - 1] + larguras[i]) / 2 + vao;
  let preciso = 0;
  for (let i = 1; i < n; i++) preciso += minimo(i);
  if (preciso > total) return centros.map((_, i) => (total * i) / (n - 1));
  const x = [...centros];
  for (let i = 1; i < n; i++) x[i] = Math.max(x[i], x[i - 1] + minimo(i));
  if (n) x[n - 1] = Math.min(x[n - 1], Math.max(total, centros[n - 1]));
  for (let i = n - 2; i >= 0; i--) x[i] = Math.min(x[i], x[i + 1] - minimo(i + 1));
  return x;
}
