/* A marca da arte na sala ao vivo (#377): o documento do y-prosemirror (o Y.XmlFragment "doc"), onde o texto de cada
   parágrafo é um Y.XmlText e a marca da arte é um atributo dos trechos ("arte", ou "arte--hash"). A mudança entra numa
   transação da sala: quem está com o escrito aberto recebe na hora, e o que ele digita ao mesmo tempo se junta, como a
   edição de um colega. (#487: a reescrita da marca pela mudança de arte do card saiu: o roteiro não é reescrito.)

   Sem `instanceof`: a sala do servidor e os testes podem ter cada um a sua cópia do Yjs. */

const nomeDaMarca = (chave) => /^(.*)--[a-zA-Z0-9+/=]{8}$/.exec(chave)?.[1] ?? chave;
const ehTexto = (item) => typeof item?.toDelta === 'function' && typeof item?.nodeName !== 'string';
const idDaArte = (atributos) => {
  for (const [chave, v] of Object.entries(atributos ?? {})) if (nomeDaMarca(chave) === 'arte' && v && typeof v === 'object') return v.id;
  return undefined;
};


/**
 * O trecho do tipo arte sem a marca, na sala do escrito (#377): ganha a marca de verdade, com um id novo (a regra do
 * JSON é `escritoComAsMarcas`, src/modelo/enviar.ts), numa transação da sala: quem está na folha recebe na hora.
 * `novoId` recebe o texto do trecho (#387: o Enviar dá o mesmo id à cópia e ao escrito).
 * @returns quantos trechos ganharam a marca
 */
export function marcarOsTrechosNaSala(ydoc, novoId, origem = 'promeiro') {
  const trechos = [];
  const andar = (item) => {
    if (typeof item?.toArray !== 'function') return;
    if (item.nodeName === 'paragraph') {
      if (item.getAttribute('tipo') !== 'arte') return;
      const textos = item.toArray().filter(ehTexto);
      const partes = textos.flatMap((t) => t.toDelta().filter((op) => typeof op.insert === 'string'));
      if (!partes.some((op) => op.insert.trim())) return;
      const ids = partes.map((op) => idDaArte(op.attributes));
      if (ids.every((id) => id !== undefined && id !== null && id === ids[0])) return;
      const ja = partes.map((op) => Object.entries(op.attributes ?? {}).find(([k, v]) => nomeDaMarca(k) === 'arte' && v && typeof v === 'object')?.[1]).find(Boolean);
      trechos.push({ textos, attrs: ja ?? { id: novoId(partes.map((op) => op.insert).join('')), subtipo: '', grupo: null, obs: '', sugerido: false } });
      return;
    }
    for (const f of item.toArray()) andar(f);
  };
  andar(ydoc.getXmlFragment('doc'));
  if (trechos.length)
    ydoc.transact(() => {
      for (const { textos, attrs } of trechos)
        for (const t of textos) {
          // a marca com outra chave (a "arte--hash" de antes) sai: fica uma só
          const outras = Object.fromEntries(t.toDelta().flatMap((op) => Object.keys(op.attributes ?? {})).filter((k) => k !== 'arte' && nomeDaMarca(k) === 'arte').map((k) => [k, null]));
          t.format(0, t.length, { ...outras, arte: attrs });
        }
    }, origem);
  return trechos.length;
}
