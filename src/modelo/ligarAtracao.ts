import type { Palpite } from './faltasDasAtracoes.ts';
import { semAcento } from './vocabularios.ts';

/* O "ligar uma atração" (#351): a busca que acha pelo nome e pelas keys, as atrações que a claquete sugere e a
   categoria que as parecidas sugerem para o cadastro rápido. Regras de tela: a leitura da claquete (a key no começo,
   o conflito, a atração pelo nome) continua a do vocabulário; aqui só se ordena e se sugere. */

/** Sem caixa, acento e pontuação, com espaço simples: como as keys se comparam. */
const comparavel = (s: string) =>
  semAcento(s)
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** A atração aparece na busca: o texto (sem caixa nem acento) está no nome ou numa das keys. A busca vazia acha todas. */
export function atracaoNaBusca(busca: string, nome: string, keys: readonly string[] = []): boolean {
  const t = comparavel(busca);
  if (!t) return true;
  return [nome, ...keys].some((x) => comparavel(x).includes(t));
}

/**
 * As atrações que a claquete sugere, na ordem: primeiro as da leitura da claquete que o app já faz (`lidas`: a da key
 * no começo, as do conflito de key, a do nome antes da data), depois as que têm uma key escrita na claquete como
 * palavra inteira: no começo, qualquer key; no meio (#365), só a de 3 letras ou mais ("VC NO BBB 2 A 11/12" → a da key
 * BBB; "CHAMADA MV 11/12" não sugere a da key MV), a key mais longa primeiro. Só as que estão em `atracoes`, sem repetir.
 */
export function sugeridasPelaClaquete(claquete: string, atracoes: readonly string[], keysDe: (nome: string) => readonly string[], lidas: readonly string[] = []): string[] {
  const n = comparavel(claquete);
  if (!n) return [];
  const existe = new Set(atracoes);
  // no começo, qualquer key; no meio, só a de 3 letras ou mais (#365)
  const escrita = (k: string) => `${n} `.startsWith(`${k} `) || (k.replace(/ /g, '').length >= 3 && ` ${n} `.includes(` ${k} `));
  const pelasKeys = atracoes
    .map((a) => ({ a, tam: Math.max(0, ...keysDe(a).map(comparavel).filter((k) => k && escrita(k)).map((k) => k.length)) }))
    .filter((x) => x.tam > 0)
    .sort((x, y) => y.tam - x.tam)
    .map((x) => x.a);
  return [...new Set([...lidas.filter((a) => existe.has(a)), ...pelasKeys])];
}

/**
 * A categoria que as atrações parecidas sugerem, a regra única das Pendências (#600) e do "Cadastrar «nome»" (#351): a
 * mais comum entre elas (no empate, a da primeira, a mais parecida). É firme só quando duas ou mais concordam e nenhuma
 * discorda; senão, incerta, com o porquê. Sem parecida com categoria, sem palpite.
 */
export function categoriaSugerida(parecidas: readonly string[], categoriaDe: (nome: string) => string): Palpite<string> | undefined {
  const contagem = new Map<string, number>();
  for (const a of parecidas) {
    const c = categoriaDe(a).trim();
    if (c) contagem.set(c, (contagem.get(c) ?? 0) + 1);
  }
  let melhor = '';
  for (const [c, n] of contagem) if (n > (contagem.get(melhor) ?? 0)) melhor = c;
  if (!melhor) return undefined;
  const total = [...contagem.values()].reduce((s, n) => s + n, 0);
  if (contagem.size === 1 && total >= 2) return { valor: melhor };
  return { valor: melhor, aviso: total === 1 ? 'Só uma atração parecida é desta categoria.' : `${contagem.get(melhor)} das ${total} atrações parecidas são desta categoria.` };
}
