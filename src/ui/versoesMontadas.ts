import { useSyncExternalStore } from 'react';

/* As versões montadas mudadas na tela (#407), antes da Pauta reler: a letra tocada muda na hora (em todas as peças da
   mesma Produção) e volta se o servidor recusar. Depois da releitura, o servidor diz o mesmo. */

const mudadas = new Map<string, boolean>();
const ouvintes = new Set<() => void>();
let versao = 0;
const chave = (producao: string, letra: string) => `${producao}|${letra}`;

/** Avisada quando uma versão muda: a Pauta relê (a editada da posição e o card aberto acompanham). */
export const VERSAO_MUDOU = 'promeiro:versao-montada';

/** Muda a versão na tela (null: volta ao que o servidor disse). */
export function mudarNaTela(producao: string, letra: string, montada: boolean | null) {
  if (montada === null) mudadas.delete(chave(producao, letra));
  else mudadas.set(chave(producao, letra), montada);
  versao += 1;
  for (const f of ouvintes) f();
}

/** A Pauta relida: o servidor já diz o que mudou na tela (o card aberto também muda as versões, #407). */
export function esquecerAsMudadas() {
  if (!mudadas.size) return;
  mudadas.clear();
  versao += 1;
  for (const f of ouvintes) f();
}

/** As letras montadas da Produção, com as mudadas na tela por cima das do servidor. */
export function montadasNaTela(producao: string, doServidor: readonly string[] = []): string[] {
  const letras = new Set(doServidor);
  for (const [k, m] of mudadas) {
    const [p, l] = k.split('|');
    if (p !== producao) continue;
    if (m) letras.add(l);
    else letras.delete(l);
  }
  return [...letras];
}

/** Redesenha quando alguma versão muda na tela (o número muda a cada mudança). */
export const useMudadasDasVersoes = () =>
  useSyncExternalStore(
    (f) => (ouvintes.add(f), () => void ouvintes.delete(f)),
    () => versao,
    () => versao,
  );
