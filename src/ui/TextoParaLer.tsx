import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { TextoDoCard } from '../dados/armazenamento';
import { extensoesDoRoteiro, Reconhecimento } from '../editor/extensoes';
import type { NoJSON } from '../modelo/tipos';
import { emVideoEAudio } from '../modelo/trecho';

/* O texto de agora do roteiro no card aberto (#408), como a revisão mostra (o mesmo schema e as mesmas marcas), só para
   ler. Mora fora do `TextoDoCard.tsx` porque traz o editor (tiptap e ProseMirror): o card o carrega sob demanda (#477),
   e o pacote inicial das Produções e da Pauta não leva o editor. */

const docVazio: NoJSON = { type: 'doc', content: [{ type: 'paragraph' }] } as NoJSON;

/** @param colunas #459: o roteiro numa coluna só vem repartido em Vídeo e Áudio (o card do editor fora do celular) */
export function TextoParaLer({ texto, colunas = false }: { texto: TextoDoCard; colunas?: boolean }) {
  const doc = texto.doc ? (colunas ? emVideoEAudio(texto.doc) : texto.doc) : docVazio;
  const editor = useEditor({
    extensions: [...extensoesDoRoteiro(), Reconhecimento],
    content: doc,
    editable: false,
    editorProps: { attributes: { class: 'texto', lang: 'pt-BR', 'aria-label': 'O texto do roteiro', 'aria-readonly': 'true' } },
  });
  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    editor.commands.setContent(doc, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, texto.doc, colunas]);
  return <EditorContent editor={editor} className="cu-texto-folha" />;
}
