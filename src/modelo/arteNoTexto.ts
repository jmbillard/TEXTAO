/* A marca da arte no texto do roteiro reescrita (#340): a mudança de arte vinda do Trello ou do card (servidor/
   mudanca-de-arte.mjs) troca o trecho sublinhado da arte pelo nome novo, com a mesma marca (o id, o tipo), em todas as
   vezes que ela aparece. Aqui, no JSON do roteiro (a cópia da fila com a sala fechada); a sala ao vivo tem a dela
   (servidor/arte-na-sala.mjs), com a mesma regra de casar. */
import { chaveDeArte } from './diferencas.ts';

export interface Renomeio {
  antes: string;
  depois: string;
}

type Marca = { type: string; attrs?: Record<string, unknown> };
type No = { type: string; text?: string; content?: No[]; marks?: Marca[]; attrs?: Record<string, unknown> };

/** O tipo no fim do nome do item ("PAREDAO (GC)"): a arte de vários tipos vira um item por tipo no card. */
const TIPO_NO_FIM = /\s*\(([^()]+)\)\s*$/;

/**
 * O texto novo do trecho da arte, quando o trecho (sem caixa, acento e pontuação) é o `antes` de algum renomeio: o
 * mesmo nome, ou o nome sem o tipo do fim, quando o `depois` tem o mesmo tipo (o tipo não vai para o texto).
 * @returns { renomeio, texto } ou null
 */
export function textoNovoDaArte(trecho: string, renomear: readonly Renomeio[]): { renomeio: Renomeio; texto: string } | null {
  const k = chaveDeArte(trecho);
  if (!k) return null;
  for (const r of renomear) {
    if (chaveDeArte(r.antes) === k) return { renomeio: r, texto: r.depois.trim() };
    const tipo = TIPO_NO_FIM.exec(r.antes)?.[1];
    const doDepois = TIPO_NO_FIM.exec(r.depois)?.[1];
    if (tipo && doDepois && chaveDeArte(tipo) === chaveDeArte(doDepois) && chaveDeArte(r.antes.replace(TIPO_NO_FIM, '')) === k) return { renomeio: r, texto: r.depois.replace(TIPO_NO_FIM, '').trim() };
  }
  return null;
}

/** O espaço da ponta do trecho fica (a marca às vezes leva o espaço depois da palavra). */
export const comAsPontas = (trecho: string, novo: string) => `${/^\s*/.exec(trecho)![0]}${novo}${/\s*$/.exec(trecho)![0]}`;

const idDaArte = (n: No) => (n.type === 'text' ? n.marks?.find((m) => m.type === 'arte')?.attrs?.id : undefined);

/**
 * Reescreve as artes do texto. Não muda o documento recebido.
 * @returns { doc (o novo), reescritas (os renomeios que acharam a arte no texto, cada um uma vez) }
 */
export function reescreverArtes<D extends No>(doc: D, renomear: readonly Renomeio[]): { doc: D; reescritas: Renomeio[] } {
  const achados = new Set<Renomeio>();
  const noParagrafo = (filhos: No[]): No[] => {
    const out: No[] = [];
    for (let i = 0; i < filhos.length; ) {
      const id = idDaArte(filhos[i]);
      if (id === undefined) {
        out.push(filhos[i++]);
        continue;
      }
      let j = i;
      let trecho = '';
      while (j < filhos.length && idDaArte(filhos[j]) === id) trecho += filhos[j++].text ?? '';
      const novo = textoNovoDaArte(trecho, renomear);
      if (novo && novo.texto) {
        achados.add(novo.renomeio);
        out.push({ ...filhos[i], text: comAsPontas(trecho, novo.texto) });
      } else out.push(...filhos.slice(i, j));
      i = j;
    }
    return out;
  };
  const andar = (n: No): No => {
    if (!n.content) return n;
    if (n.type === 'paragraph') return { ...n, content: noParagrafo(n.content) };
    return { ...n, content: n.content.map(andar) };
  };
  const novo = andar(doc) as D;
  const reescritas = renomear.filter((r) => achados.has(r));
  return { doc: reescritas.length ? novo : doc, reescritas };
}

/** A marca da arte que mudou no Trello ou no card (#340), como as telas mostram. */
export interface MarcaDaArte {
  deOnde: string;
  quem: string | null;
  quando: string;
  antes: string;
}

/**
 * O que a marca diz: o rótulo curto ("mudou no Trello", "mudou no card") e a dica com quem, quando e o nome de antes
 * ("Juliana Ficticia mudou no Trello em 1/12 14h02 · antes: AO VIVO HOJE XYZ"). A hora sai no relógio local.
 */
export function textoDaMarca(m: MarcaDaArte): { rotulo: string; dica: string } {
  const rotulo = m.deOnde === 'lista' ? 'mudou no card' : 'mudou no Trello';
  const t = Date.parse(m.quando);
  const d = Number.isNaN(t) ? null : new Date(t);
  const quando = d ? ` em ${d.getDate()}/${d.getMonth() + 1} ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}` : '';
  const quem = m.quem ? `${m.quem} ` : '';
  return { rotulo, dica: `${quem}${rotulo}${quando} · antes: ${m.antes}` };
}
