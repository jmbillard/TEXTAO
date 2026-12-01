/* A marca da arte no texto do roteiro reescrita de fora da revisão (#339): a arte renomeada na lista (da revisão ou do
   card) muda o trecho sublinhado no texto da cópia da fila, e a arte continua a mesma (o mesmo id, o mesmo tipo, a
   mesma observação). A mudança que vem do Trello (#340) usa a mesma regra. Sem rede, só sintaxe que o Node apaga: o
   servidor usa o mesmo módulo no JSON do roteiro guardado (e a versão do documento compartilhado, a da sala, fica em
   servidor/doc-da-sala.mjs). */
import { chaveDeArte } from './diferencas.ts';

type Marca = { type: string; attrs?: Record<string, unknown> };
export type NoDoTexto = { type: string; text?: string; content?: NoDoTexto[]; marks?: Marca[]; attrs?: Record<string, unknown> };

const idDaArte = (n: NoDoTexto): unknown => (n.type === 'text' && n.text ? (n.marks?.find((m) => m.type === 'arte')?.attrs?.id ?? null) : null);

/**
 * O trecho da marca com o texto novo, com os espaços das pontas como estavam (o espaço que a marca já levava fica; o
 * que se digita na lista não leva espaço nas pontas).
 */
export function comOTextoNovo(trecho: string, novo: string): string {
  const [, ini, , fim] = /^(\s*)([\s\S]*?)(\s*)$/.exec(trecho) ?? ['', '', '', ''];
  return `${ini}${novo.trim()}${fim}`;
}

/**
 * Reescreve, no documento do roteiro (o JSON do ProseMirror), toda marca da arte `antes` (pela chave: sem caixa, acento
 * e pontuação, como a arte que aparece de novo) com o texto `depois`. Cada marca é a faixa contínua do mesmo id (como
 * o exportar a lê); o texto novo fica no primeiro pedaço da faixa, com as marcas dele, e os outros pedaços saem.
 * @returns o documento novo (o mesmo, sem nenhuma marca da arte) e quantas marcas mudaram
 */
export function reescreverAMarca<D extends NoDoTexto>(doc: D, antes: string, depois: string): { doc: D; trocadas: number } {
  const k = chaveDeArte(antes);
  let trocadas = 0;
  if (!k || !chaveDeArte(depois)) return { doc, trocadas };
  const andar = (no: NoDoTexto): NoDoTexto => {
    if (!no.content) return no;
    const filhos = no.content;
    const content: NoDoTexto[] = [];
    for (let i = 0; i < filhos.length; ) {
      const id = idDaArte(filhos[i]);
      if (id == null) {
        content.push(andar(filhos[i]));
        i++;
        continue;
      }
      let j = i;
      let texto = '';
      while (j < filhos.length && idDaArte(filhos[j]) === id) texto += filhos[j++].text ?? '';
      if (chaveDeArte(texto) === k) {
        content.push({ ...filhos[i], text: comOTextoNovo(texto, depois) });
        trocadas++;
      } else content.push(...filhos.slice(i, j));
      i = j;
    }
    return { ...no, content };
  };
  const novo = andar(doc) as D;
  return { doc: trocadas ? novo : doc, trocadas };
}

/**
 * O que a meta do roteiro guarda pela chave da arte e acompanha o nome novo: o fogo (`complexidade`) e a arte do
 * acervo devolvida à lista (`produzir`). A arte que já existe ou não vai ser produzida não está no checklist (não se
 * renomeia na lista).
 */
export function metaComONome<M extends { complexidade?: Record<string, 2 | 3>; produzir?: string[] }>(meta: M, antes: string, depois: string): M {
  const [ka, kd] = [chaveDeArte(antes), chaveDeArte(depois)];
  if (!ka || !kd || ka === kd) return meta;
  const r = { ...meta };
  if (meta.complexidade && ka in meta.complexidade) {
    const { [ka]: nivel, ...resto } = meta.complexidade;
    r.complexidade = kd in resto ? resto : { ...resto, [kd]: nivel };
  }
  if (meta.produzir?.includes(ka)) r.produzir = [...new Set(meta.produzir.map((x) => (x === ka ? kd : x)))];
  return r;
}
