/* A cor e o nome curto de cada pessoa (as bolinhas, as rubricas, quem está junto). Moram fora de colaboracao.ts, que
   traz o Yjs e o WebSocket da edição simultânea: as telas que só pintam a bolinha não puxam o Yjs para o pacote inicial
   (#477). */

/** Cores de destaque que leem bem como texto e como grifo, nos dois temas. Nenhuma é o laranja do app. */
export const PALETA: { cor: string; nome: string }[] = [
  { cor: '#3a35e0', nome: 'Anil' },
  { cor: '#1f6fbf', nome: 'Azul' },
  { cor: '#0f6b63', nome: 'Petróleo' },
  { cor: '#2e7d32', nome: 'Verde' },
  { cor: '#a16207', nome: 'Mostarda' },
  { cor: '#b0175a', nome: 'Magenta' },
  { cor: '#6d28d9', nome: 'Roxo' },
  { cor: '#9f1239', nome: 'Vinho' },
];
const CORES = PALETA.map((p) => p.cor);

/** Cores que as pessoas escolheram no perfil (vêm do servidor); quem não escolheu fica com a sorteada. */
const escolhidas = new Map<string, string>();
export function registrarCores(lista: { email: string; cor: string | null }[]) {
  for (const { email, cor } of lista) {
    const e = email.toLowerCase();
    if (cor) escolhidas.set(e, cor);
    else escolhidas.delete(e);
  }
}

/** A cor que a pessoa escolheu, ou null sem escolha (a sorteada). */
export const corEscolhida = (email: string): string | null => escolhidas.get(email.toLowerCase()) ?? null;

/** A cor da pessoa: a que ela escolheu ou, sem escolha, sempre a mesma pelo e-mail, em qualquer computador. */
export function corDe(email: string): string {
  const escolhida = corEscolhida(email);
  if (escolhida) return escolhida;
  let h = 0;
  for (const c of email) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES[h % CORES.length];
}
/** A cor sorteada, para mostrar como "padrão" no seletor. */
export function corSorteada(email: string): string {
  let h = 0;
  for (const c of email) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CORES[h % CORES.length];
}

/** O primeiro nome, para a rubrica à mão ("Ana tá vendo"). */
export const primeiroNome = (nome: string) => nome.split(/\s+/)[0];
/** As iniciais da bolinha de quem está junto: a do primeiro nome e a do último. */
export const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .filter((_, i, a) => i === 0 || i === a.length - 1)
    .join('')
    .toUpperCase();
/** "Ana", "Ana e Bruno", "Ana e mais 2". */
export const nomesCurtos = (pessoas: { nome: string }[]) =>
  pessoas.length <= 2 ? pessoas.map((p) => primeiroNome(p.nome)).join(' e ') : `${primeiroNome(pessoas[0].nome)} e mais ${pessoas.length - 1}`;

export interface Presente {
  nome: string;
  email: string;
  cor: string;
}
