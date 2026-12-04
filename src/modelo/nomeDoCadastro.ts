/**
 * O nome de uma pessoa como o cadastro (Pessoas e papéis) o guarda (#467). O nome que o roteiro leva em `criadoPor`
 * é o do login de quando ela o criou: pode ter mudado e nunca é o do cadastro. Sem cadastro, cai no do login.
 */
export function nomeDoCadastro(email: string | undefined, nomeDoLogin: string | undefined, cadastro: readonly { email: string; nome: string }[]): string | undefined {
  const e = (email ?? '').trim().toLowerCase();
  const achada = e ? cadastro.find((p) => p.email.trim().toLowerCase() === e) : undefined;
  return achada?.nome.trim() || nomeDoLogin || undefined;
}
