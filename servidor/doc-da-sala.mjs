/* O texto da sala ao vivo em JSON (#191). Na sala, o documento é um Y.XmlFragment "doc", do jeito do y-prosemirror: cada
   nó é um Y.XmlElement (o nome do nó e os atributos), e o texto, um Y.XmlText cujos trechos levam as marcas como
   atributos (a marca que pode se sobrepor ganha um sufixo "--hash"). Para o roteiro escrito no PROMeiro, é a sala que
   grava: o servidor lê dali o JSON que a lista, o histórico e o Enviar usam, sem precisar do schema do editor.

   Sem `instanceof`: a sala do servidor e os testes podem ter cada um a sua cópia do Yjs. */
import { chaveDeArte } from '../src/modelo/diferencas.ts';
import { comOTextoNovo } from '../src/modelo/marcaNoTexto.ts';

/** O nome da marca, sem o sufixo da marca que pode se sobrepor (o mesmo `yattr2markname` do y-prosemirror). */
const nomeDaMarca = (chave) => /^(.*)--[a-zA-Z0-9+/=]{8}$/.exec(chave)?.[1] ?? chave;

const ehTexto = (item) => typeof item?.toDelta === 'function' && typeof item?.nodeName !== 'string';

function textos(item) {
  return item.toDelta().flatMap((d) => {
    if (typeof d.insert !== 'string' || !d.insert) return [];
    const no = { type: 'text', text: d.insert };
    const marcas = Object.entries(d.attributes ?? {}).map(([chave, attrs]) => ({ type: nomeDaMarca(chave), ...(attrs && typeof attrs === 'object' && Object.keys(attrs).length ? { attrs } : {}) }));
    if (marcas.length) no.marks = marcas;
    return [no];
  });
}

function noDe(item) {
  if (ehTexto(item)) return textos(item);
  if (typeof item?.nodeName !== 'string') return [];
  const no = { type: item.nodeName };
  const attrs = item.getAttributes();
  if (Object.keys(attrs).length) no.attrs = attrs;
  const filhos = item.toArray().flatMap(noDe);
  if (filhos.length) no.content = filhos;
  return [no];
}

/**
 * O documento ProseMirror (JSON) do fragmento "doc" da sala. O fragmento vazio vira o documento com um parágrafo vazio,
 * como o Novo roteiro nasce.
 * @param {{ getXmlFragment: (nome: string) => { toArray: () => unknown[] } }} ydoc
 */
export function docDaSala(ydoc) {
  const conteudo = ydoc.getXmlFragment('doc').toArray().flatMap(noDe);
  return { type: 'doc', content: conteudo.length ? conteudo : [{ type: 'paragraph' }] };
}

/** A sala tem texto ou metadados (alguém já a preencheu). */
export const salaPreenchida = (ydoc) => ydoc.getXmlFragment('doc').length > 0 || ydoc.getMap('meta').size > 0;

/**
 * A marca da arte reescrita no documento compartilhado (#339, a mesma regra de src/modelo/marcaNoTexto.ts no JSON):
 * cada faixa contínua da marca "arte" com o mesmo id cujo texto tem a chave de `antes` passa a dizer `depois`, com os
 * atributos (as marcas) do primeiro pedaço. Só os trechos da arte mudam, numa transação: quem está editando o resto do
 * texto ao mesmo tempo não perde nada (o Yjs junta as duas edições).
 * @returns quantas marcas mudaram
 */
export function reescreverAArteNaSala(ydoc, antes, depois) {
  const k = chaveDeArte(String(antes ?? ''));
  if (!k || !chaveDeArte(String(depois ?? ''))) return 0;
  let trocadas = 0;
  const noTexto = (yt) => {
    const faixas = [];
    let pos = 0;
    for (const d of yt.toDelta()) {
      const tam = typeof d.insert === 'string' ? d.insert.length : 1;
      const chave = Object.keys(d.attributes ?? {}).find((c) => nomeDaMarca(c) === 'arte');
      const attrs = chave ? d.attributes[chave] : null;
      const id = typeof d.insert === 'string' && attrs && typeof attrs === 'object' ? (attrs.id ?? null) : null;
      const ultima = faixas.at(-1);
      if (id != null && ultima?.id === id && ultima.fim === pos) {
        ultima.texto += d.insert;
        ultima.fim += tam;
      } else if (id != null) faixas.push({ id, ini: pos, fim: pos + tam, texto: d.insert, atributos: d.attributes });
      pos += tam;
    }
    // do fim para o começo: as posições das faixas de antes não mudam
    for (const f of faixas.reverse()) {
      if (chaveDeArte(f.texto) !== k) continue;
      yt.delete(f.ini, f.fim - f.ini);
      yt.insert(f.ini, comOTextoNovo(f.texto, String(depois)), f.atributos);
      trocadas++;
    }
  };
  const andar = (el) => {
    for (const filho of el.toArray()) {
      if (ehTexto(filho)) noTexto(filho);
      else if (typeof filho?.nodeName === 'string') andar(filho);
    }
  };
  ydoc.transact(() => andar(ydoc.getXmlFragment('doc')));
  return trocadas;
}
