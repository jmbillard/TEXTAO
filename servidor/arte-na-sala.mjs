/* A marca da arte reescrita na sala ao vivo (#340): o documento do y-prosemirror (o Y.XmlFragment "doc"), onde o texto
   de cada parágrafo é um Y.XmlText e a marca da arte é um atributo dos trechos ("arte", ou "arte--hash"). A mudança entra
   numa transação da sala: quem está com a revisão aberta recebe na hora, e o que ele digita ao mesmo tempo se junta,
   como a edição de um colega. A regra de casar o trecho é a do JSON (src/modelo/arteNoTexto.ts).

   Sem `instanceof`: a sala do servidor e os testes podem ter cada um a sua cópia do Yjs. */
import { comAsPontas, textoNovoDaArte } from '../src/modelo/arteNoTexto.ts';

const nomeDaMarca = (chave) => /^(.*)--[a-zA-Z0-9+/=]{8}$/.exec(chave)?.[1] ?? chave;
const ehTexto = (item) => typeof item?.toDelta === 'function' && typeof item?.nodeName !== 'string';
const idDaArte = (atributos) => {
  for (const [chave, v] of Object.entries(atributos ?? {})) if (nomeDaMarca(chave) === 'arte' && v && typeof v === 'object') return v.id;
  return undefined;
};

function textosDa(item, out = []) {
  if (ehTexto(item)) out.push(item);
  else if (typeof item?.toArray === 'function') for (const f of item.toArray()) textosDa(f, out);
  return out;
}

/**
 * Reescreve as artes do texto da sala (numa transação, com a origem `origem`).
 * @param ydoc o documento da sala
 * @param renomear [{ antes, depois }]
 * @returns os renomeios que acharam a arte no texto
 */
export function reescreverArtesNaSala(ydoc, renomear, origem = 'promeiro') {
  const achados = new Set();
  const textos = textosDa(ydoc.getXmlFragment('doc'));
  // o que trocar em cada texto, do fim para o começo (os índices de antes continuam valendo)
  const trocas = [];
  for (const t of textos) {
    const delta = t.toDelta();
    let pos = 0;
    const daqui = [];
    for (let i = 0; i < delta.length; ) {
      const op = delta[i];
      const tam = typeof op.insert === 'string' ? op.insert.length : 1;
      const id = typeof op.insert === 'string' ? idDaArte(op.attributes) : undefined;
      if (id === undefined) {
        pos += tam;
        i++;
        continue;
      }
      const ini = pos;
      let trecho = '';
      let j = i;
      while (j < delta.length && typeof delta[j].insert === 'string' && idDaArte(delta[j].attributes) === id) {
        trecho += delta[j].insert;
        j++;
      }
      pos += trecho.length;
      const novo = textoNovoDaArte(trecho, renomear, id);
      if (novo && novo.texto) {
        achados.add(novo.renomeio);
        daqui.push({ ini, tam: trecho.length, texto: comAsPontas(trecho, novo.texto), atributos: op.attributes });
      }
      i = j;
    }
    if (daqui.length) trocas.push({ t, daqui: daqui.reverse() });
  }
  if (trocas.length)
    ydoc.transact(() => {
      for (const { t, daqui } of trocas)
        for (const x of daqui) {
          t.delete(x.ini, x.tam);
          t.insert(x.ini, x.texto, x.atributos);
        }
    }, origem);
  return renomear.filter((r) => achados.has(r));
}
