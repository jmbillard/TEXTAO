import { useEffect, useState } from 'react';
import type { Editor } from '@tiptap/core';
import type { Node as NoPM } from '@tiptap/pm/model';
import type { NoJSON } from '../modelo/tipos';

/* O texto da folha para quem só lê o documento (#460): a lateral, o rodapé, o resumo do Mandar e a linha dos palpites.
   Eles não acompanham o cursor: releem só quando o texto muda, no máximo uma vez a cada espera curta (a primeira
   mudança relê na hora, a digitação que segue não relê a cada tecla), e o JSON de um documento é feito uma vez só, para todos. */

const ESPERA_MS = 150;

const emJSON = new WeakMap<NoPM, NoJSON>();
/** O JSON do documento, feito uma vez por documento (os cartões que leem o mesmo texto dividem a conta). */
export function jsonDoDoc(doc: NoPM): NoJSON {
  let json = emJSON.get(doc);
  if (!json) {
    json = doc.toJSON() as NoJSON;
    emJSON.set(doc, json);
  }
  return json;
}

export interface DocLido {
  /** o documento do ProseMirror, para as contas que andam por ele (as posições, os palpites) */
  no: NoPM;
  json: NoJSON;
}

/** O texto do editor, relido quando o documento muda (o texto que chega da sala também conta), nunca pela seleção. */
export function useDocDoEditor(editor: Editor): DocLido {
  const [lido, setLido] = useState(() => ({ de: editor, no: editor.state.doc }));
  useEffect(() => {
    setLido((v) => (v.de === editor && v.no === editor.state.doc ? v : { de: editor, no: editor.state.doc }));
    let espera = 0;
    let lidoEm = 0;
    const ler = () => {
      espera = 0;
      lidoEm = performance.now();
      if (!editor.isDestroyed) setLido({ de: editor, no: editor.state.doc });
    };
    const mudou = ({ transaction }: { transaction: { docChanged: boolean } }) => {
      if (!transaction.docChanged || espera) return;
      // a primeira mudança depois de um tempo parado relê na hora; as que vêm logo atrás esperam o fim da espera
      const falta = ESPERA_MS - (performance.now() - lidoEm);
      if (falta <= 0) ler();
      else espera = window.setTimeout(ler, falta);
    };
    editor.on('transaction', mudou);
    return () => {
      clearTimeout(espera);
      editor.off('transaction', mudou);
    };
  }, [editor]);
  // o editor que acabou de chegar já vem lido
  const no = lido.de === editor ? lido.no : editor.state.doc;
  return { no, json: jsonDoDoc(no) };
}
