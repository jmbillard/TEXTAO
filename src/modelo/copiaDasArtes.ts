/* A cópia das artes no card (#487, ADR 0014): o card tem a própria cópia das artes, e cada arte guarda o nome de origem
   (o nome dela no roteiro). Regras puras, as mesmas no servidor e no navegador. Só sintaxe que o Node apaga. */
import { chaveDeArte } from './diferencas.ts';
import { renomeioNoTexto } from './arteNoTexto.ts';

/** O que a regra lê de uma arte do card: o nome na cópia e o de origem (sem ele, a arte não tem vínculo com o roteiro). */
export interface ArteComOrigem {
  nome: string;
  origem?: string;
}

/**
 * O nome de origem de uma arte do card (a linha da lista, com os itens dela), pelo vínculo de cada item: o do primeiro
 * item com vínculo, sem o tipo do fim quando o item tem o mesmo tipo ("AGORA (RDP)" do item "HOJE (RDP)" é "AGORA").
 * @param itens os itens da arte no card ("HOJE", ou "HOJE (RDP)" e "HOJE (CRT)")
 * @param origens { item do card: o nome de origem dele }
 * @returns o nome de origem, ou undefined sem vínculo (a arte de fora do texto, a alteração, o card sem roteiro)
 */
export function origemDaArte(itens: readonly string[], origens: Readonly<Record<string, string>>): string | undefined {
  const item = itens.find((i) => typeof origens[i] === 'string');
  if (item === undefined) return undefined;
  return itens.length > 1 ? renomeioNoTexto({ antes: origens[item], depois: item }).antes : origens[item];
}

/** A arte mexida no card (#487): o nome no card é outro que o de origem. A sem vínculo não é mexida nem intocada. */
export const ehMexida = (a: ArteComOrigem): boolean => typeof a.origem === 'string' && a.origem.trim() !== a.nome.trim();

/** A dica de leitura de uma arte do roteiro (#487): o nome dela no roteiro e o nome que ela tem no card. */
export interface DicaNoCard {
  roteiro: string;
  card: string;
}

/**
 * As dicas de leitura (#487, regra 2): a arte do roteiro cujo nome no card é diferente mostra "no card: X" na revisão e
 * na escrita. Só as mexidas; cada arte do roteiro uma vez (a primeira).
 */
export function dicasNoCard(artes: readonly ArteComOrigem[]): DicaNoCard[] {
  const out: DicaNoCard[] = [];
  for (const a of artes) {
    if (!ehMexida(a) || out.some((d) => chaveDeArte(d.roteiro) === chaveDeArte(a.origem!))) continue;
    out.push({ roteiro: a.origem!.trim(), card: a.nome.trim() });
  }
  return out;
}

/** O texto da dica de leitura (#487): "no card: HOJE 22H". */
export const textoDaDica = (d: DicaNoCard): string => `no card: ${d.card}`;

/**
 * A dica de uma marca de arte do texto (o trecho sublinhado): a da arte do roteiro com o mesmo nome (sem caixa, acento e
 * pontuação, como o casamento da marca com a arte em todo lugar).
 * @returns a dica, ou null (a marca de outra arte, a vazia)
 */
export function dicaDaMarca(trecho: string, dicas: readonly DicaNoCard[]): DicaNoCard | null {
  const k = chaveDeArte(trecho);
  if (!k) return null;
  return dicas.find((d) => chaveDeArte(d.roteiro) === k) ?? null;
}

/**
 * O "usar a do roteiro" da linha do tempo (#487, regra 3): o aviso "o roteiro mudou esta arte para X" leva o botão
 * enquanto a arte do card ainda está mexida com o nome de origem X; só o aviso mais novo de cada arte.
 * @param itens a linha do tempo, do mais novo para o mais velho (`doRoteiro` só nos avisos)
 * @param artes as artes do card de agora
 * @returns para cada item, o nome da arte no card de agora (o que o "usar a do roteiro" pede), ou null
 */
export function usarADoRoteiroNoTempo(itens: readonly { doRoteiro?: { roteiro: string } }[], artes: readonly ArteComOrigem[]): (string | null)[] {
  const usadas = new Set<string>();
  return itens.map((i) => {
    if (!i.doRoteiro) return null;
    const k = chaveDeArte(i.doRoteiro.roteiro);
    const a = artes.find((x) => ehMexida(x) && chaveDeArte(x.origem!) === k);
    if (!a || usadas.has(a.nome)) return null;
    usadas.add(a.nome);
    return a.nome;
  });
}
